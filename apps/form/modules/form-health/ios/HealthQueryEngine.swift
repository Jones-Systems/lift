import ExpoModulesCore
import Foundation
import HealthKit

private struct HealthQueryInput: Decodable {
  let type: String
  let from: String
  let to: String
  let anchor: String?
  let limit: Int
}

private struct HealthPageUnit {
  let record: HealthRecord?
  let tombstones: [HealthTombstone]
  var size: Int { (record?.values.count ?? 0) + tombstones.count }
  // Each value is sent as an entry of its own that repeats the record's fields, so this counts them that way.
  func bytes() throws -> Int {
    let encoder = JSONEncoder()
    var total = 0
    for tombstone in tombstones { total += try encoder.encode(tombstone).count + 50 }
    if let record {
      let one = try encoder.encode(record).count + 200
      total += one * record.values.count
    }
    return total
  }
}

private final class HealthQueryRun {
  let id = UUID()
  let epoch: UInt64
  let context: HealthQueryContext
  let promise: Promise
  let input: HealthQueryInput
  let baseline: HealthJournal
  let held: HealthStreamJournal
  var members: [String: HealthMember]
  var buckets: [String: HealthBucket]
  var ledger: [String: HealthBucketLedger]
  var anchor: HKQueryAnchor?
  var dirty = Set<String>()
  var deleted = Set<String>()
  var scanned = 0
  var rounds = 0
  var units: [HealthPageUnit] = []
  var revision: Int64
  var activeQuery: HKQuery?
  var deadline: DispatchWorkItem?
  var expectedByBucket: [String: Set<String>] = [:]
  // Set when the whole window is being read again, to what was known before that.
  var known: Set<String>?
  // Set when that was because the change list did not match. It is done once.
  var again = false
  // When the oldest entry this phone can see ended.
  var oldest: Date?
  // Every sample behind what this window has already published. Each must still be a known member.
  private(set) lazy var published: Set<String> = {
    var result = Set<String>()
    for bucket in buckets.keys {
      guard let entry = baseline.ledger[bucket] else { continue }
      for ids in entry.contributors.values { result.formUnion(ids) }
    }
    return result
  }()

  init(epoch: UInt64, context: HealthQueryContext, promise: Promise, input: HealthQueryInput,
       baseline: HealthJournal, stream: HealthStreamJournal) throws {
    self.epoch = epoch; self.context = context; self.promise = promise; self.input = input; self.baseline = baseline; held = stream
    members = stream.members; buckets = stream.buckets; ledger = baseline.ledger; revision = baseline.revision
    if let data = stream.anchor {
      guard data.count <= 64 * 1024, let decoded = try NSKeyedUnarchiver.unarchivedObject(ofClass: HKQueryAnchor.self, from: data) else {
        throw healthFailure("health_anchor_invalid")
      }
      anchor = decoded
      // Every so often, compare with everything that is there. That finds deletions Apple forgot to list, and older
      // entries that became visible when the person allowed this type later, even if nothing was here before.
      if stream.wholeAt.map({ abs($0.timeIntervalSinceNow) > HealthQueryLimits.wholeRead }) ?? true { readWhole() }
    }
  }
}

extension HealthQueryRun {
  // Starts from the beginning of the window.
  func readWhole() {
    known = (known ?? []).union(published).union(members.keys)
    members = [:]
    expectedByBucket = [:]
    dirty = Set(buckets.keys)
    units = []
    ledger = baseline.ledger
    revision = baseline.revision
    anchor = nil
    oldest = nil
    scanned = 0
    rounds = 0
  }

  // A known sample that is not there any more was deleted, or is hidden: the person can switch access off, or limit how
  // far back Form may look. Only one that is newer than something still visible is certainly deleted. For the others,
  // their days stay exactly as they were published.
  func settleAbsent(_ known: Set<String>) throws {
    var untouched = Set<String>()
    for id in known.subtracting(members.keys) {
      guard let member = held.members[id] else {
        guard !published.contains(id) else { throw healthFailure("health_missing_survivors") }
        deleted.insert(id)
        continue
      }
      let starts = try member.buckets.compactMap { buckets[$0]?.start }.map { try healthDate($0) }
      if let oldest, let first = starts.min(), oldest <= first {
        deleted.insert(id)
      } else {
        members[id] = member
        untouched.formUnion(member.buckets)
      }
    }
    dirty.subtract(untouched)
  }
}

private enum HealthQueryOpening {
  case page([String: Any])
  case scan(HealthJournal, HealthStreamJournal)
}

// Main-queue ownership matches FormHealthModule. No observer/update handler is registered.
// Reading and writing the position files is the exception: that runs on `files`, one piece at a time and in order.
final class HealthQueryEngine: @unchecked Sendable {
  private let healthStore: () -> HKHealthStore
  private var binding: (context: HealthQueryContext, journalId: String)?
  private var run: HealthQueryRun?
  private var epoch: UInt64 = 0
  private var opening = false
  // Shared by every engine in the app, so a save by one that is closing can't land after another's erase.
  private static let files = DispatchQueue(label: "form.health.files", qos: .userInitiated)

  init(healthStore: @escaping () -> HKHealthStore) { self.healthStore = healthStore }

  var isQueryInFlight: Bool { run != nil || opening }

  // A cancelled operation may still finish its file work. That is no different from the app closing just after a save:
  // the next bind reads whatever is there, and an erased connection cannot be written again.
  private func onFiles<T>(_ work: @escaping () throws -> T, then: @escaping (Result<T, Error>) -> Void) {
    Self.files.async {
      let result = Result { try work() }
      DispatchQueue.main.async { then(result) }
    }
  }

  func cancel(_ code: String) {
    epoch &+= 1
    let previous = run
    run = nil
    opening = false
    binding = nil
    previous?.deadline?.cancel()
    let query = previous?.activeQuery
    previous?.activeQuery = nil
    if let query { healthStore().stop(query) }
    previous?.promise.reject(healthFailure(code))
  }

  func bind(context raw: [String: Any], checkpoint rawCheckpoint: [String: Any], mode: String, promise: Promise) {
    cancel("health_context_changed")
    let started = epoch
    do {
      let context = try Self.decodeContext(raw)
      let checkpoint = try Self.decodeCheckpoint(rawCheckpoint, context: context)
      onFiles({ try Self.open(context, checkpoint: checkpoint, mode: mode) }) { [weak self] result in
        guard let self, self.epoch == started else { promise.reject(healthFailure("health_cancelled")); return }
        switch result {
        case .success(let journal):
          self.binding = (context, journal.journalId)
          promise.resolve(Self.receipt(journal, context: context))
        case .failure(let error): promise.reject(error)
        }
      }
    } catch { promise.reject(error) }
  }

  private static func open(_ context: HealthQueryContext, checkpoint: HealthServerCheckpoint, mode: String) throws -> HealthJournal {
    let store = try HealthQueryJournalStore()
    var journal: HealthJournal
    if mode == "create_connection" {
      guard checkpoint.cursor == nil else { throw healthFailure("health_checkpoint_mismatch") }
      journal = try store.create(context.namespace, accountId: context.accountId)
    } else {
      guard mode == "resume" || mode == "create_stream" else { throw healthFailure("health_invalid_context") }
      journal = try store.load(context.namespace)
    }
    if let existing = journal.streams[context.contextId] {
      guard mode == "resume", existing.context.matches(context) else { throw healthFailure("health_context_mismatch") }
    } else {
      guard mode != "resume", checkpoint.cursor == nil,
        journal.streams.values.allSatisfy({ $0.prepared == nil }) else { throw healthFailure("health_reconciliation_required") }
      try makeRoom(in: &journal, for: context)
      guard journal.streams.count < HealthQueryLimits.streams else { throw healthFailure("health_reconciliation_required") }
      journal.streams[context.contextId] = HealthStreamJournal(context: context, cursor: nil, anchor: nil, members: [:], buckets: [:], prepared: nil)
      journal = try store.save(journal, expectedSerial: journal.serial)
    }
    let settled = try reconcile(journal, context: context, checkpoint: checkpoint, store: store)
    guard settled.streams[context.contextId]?.prepared?.withheld == true else { return settled }
    return try drop(settled, context: context, store: store)
  }

  // Lets go of saved pages the server does not have. The position in Apple Health is still the one from before them, so
  // the next read finds their entries again. What confirmed pages of the same batch published stays known, so nothing is
  // published twice or left behind.
  private static func drop(_ journal: HealthJournal, context: HealthQueryContext, store: HealthQueryJournalStore) throws -> HealthJournal {
    var next = journal
    guard var stream = next.streams[context.contextId], let prepared = stream.prepared else { return journal }
    for page in prepared.pages.prefix(prepared.acknowledgedThrough + 1) {
      for id in page.output.records.map(\.id) + page.output.tombstones.map(\.id) {
        // "hk1:<bucket>:<incarnation>", and for a tombstone ":<metric>".
        let parts = id.split(separator: ":")
        guard parts.count >= 3 else { throw healthFailure("health_journal_invalid") }
        let bucket = String(parts[1])
        next.ledger[bucket] = prepared.ledger[bucket]
      }
    }
    stream.members.merge(prepared.members) { _, new in new }
    stream.buckets.merge(prepared.buckets) { _, new in new }
    stream.prepared = nil
    // If this batch came from reading the whole window, what that found goes with it.
    stream.wholeAt = nil
    next.streams[context.contextId] = stream
    return try store.save(next, expectedSerial: journal.serial)
  }

  // Windows of one type run end to end and only forward, so no day is ever published under two windows.
  // Opening one lets go of the oldest beyond the limit: Form keeps its copy, and those days are never read again.
  private static func makeRoom(in journal: inout HealthJournal, for context: HealthQueryContext) throws {
    var held: [(key: String, start: Date, stream: HealthStreamJournal)] = []
    for (key, stream) in journal.streams where stream.context.type == context.type {
      held.append((key: key, start: try healthDate(stream.context.from), stream: stream))
    }
    held.sort { $0.start < $1.start }
    guard let newest = held.last?.stream else { return }
    // A window cannot change its normalization or timezone by opening the next one.
    guard newest.context.to == context.from, newest.context.timeZone == context.timeZone,
      newest.context.normalizationVersion == context.normalizationVersion else { throw healthFailure("health_context_mismatch") }
    // Moving on from a window that was never read would leave a gap.
    guard newest.cursor != nil else { throw healthFailure("health_reconciliation_required") }
    for old in held.dropLast(HealthQueryLimits.windowsPerType - 1) {
      journal.streams.removeValue(forKey: old.key)
      for bucket in old.stream.buckets.keys { journal.ledger.removeValue(forKey: bucket) }
    }
  }

  /// Drops a saved page the server does not have, so its entries are read from Apple Health again. A page it does have is kept.
  func discardPage(contextId: String, checkpoint raw: [String: Any], promise: Promise) {
    reconcile(contextId: contextId, checkpoint: raw, dropping: true, promise: promise)
  }

  func reconcile(contextId: String, checkpoint raw: [String: Any], dropping: Bool = false, promise: Promise) {
    let started = epoch
    do {
      guard !isQueryInFlight, let binding, binding.context.contextId == contextId else { throw healthFailure("health_context_unbound") }
      let context = binding.context, journalId = binding.journalId
      let checkpoint = try Self.decodeCheckpoint(raw, context: context)
      onFiles({ () throws -> HealthJournal in
        let store = try HealthQueryJournalStore()
        let current = try store.load(context.namespace)
        guard current.journalId == journalId else { throw healthFailure("health_context_mismatch") }
        let settled = try Self.reconcile(current, context: context, checkpoint: checkpoint, store: store)
        return try dropping ? Self.drop(settled, context: context, store: store) : settled
      }) { [weak self] result in
        guard let self, self.epoch == started else { promise.reject(healthFailure("health_cancelled")); return }
        switch result {
        case .success(let journal): promise.resolve(Self.receipt(journal, context: context))
        case .failure(let error): promise.reject(error)
        }
      }
    } catch { promise.reject(error) }
  }

  private static func reconcile(_ journal: HealthJournal, context: HealthQueryContext, checkpoint: HealthServerCheckpoint,
                                store: HealthQueryJournalStore) throws -> HealthJournal {
    var next = journal
    guard var stream = next.streams[context.contextId], stream.context.matches(context) else { throw healthFailure("health_context_mismatch") }
    if checkpoint.cursor == stream.cursor { return journal }
    guard var prepared = stream.prepared else { throw healthFailure("health_checkpoint_mismatch") }
    let index = prepared.acknowledgedThrough + 1
    guard index >= 0, index < prepared.pages.count, index <= prepared.issuedThrough,
      prepared.pages[index].output.anchor == checkpoint.cursor,
      prepared.pages[index].inputCursor == stream.cursor else { throw healthFailure("health_checkpoint_mismatch") }
    prepared.acknowledgedThrough = index
    stream.cursor = checkpoint.cursor
    if index == prepared.pages.count - 1 {
      stream.anchor = prepared.anchor
      stream.members = prepared.members
      stream.buckets = prepared.buckets
      next.ledger = prepared.ledger
      stream.prepared = nil
    } else { stream.prepared = prepared }
    next.streams[context.contextId] = stream
    return try store.save(next, expectedSerial: journal.serial)
  }

  func forget(context raw: [String: Any], journalId: String, expectedSerial: Int64, receipt: String, promise: Promise) {
    do {
      let context = try Self.decodeContext(raw)
      if let binding, binding.context.namespace != context.namespace { throw healthFailure("health_purge_mismatch") }
      cancel("health_context_forgotten")
      onFiles({
        try HealthQueryJournalStore().forget(namespace: context.namespace, journalId: journalId, expectedSerial: expectedSerial, receipt: receipt)
      }) { Self.settle(promise, $0) }
    } catch { promise.reject(error) }
  }

  /// The person disconnected, or the account is gone. Unlike `forget`, this needs no exact position.
  func erase(identity raw: [String: Any], receipt: String, promise: Promise) {
    do {
      let identity = try Self.decodeIdentity(raw)
      guard !receipt.isEmpty, receipt.utf8.count <= 200 else { throw healthFailure("health_purge_mismatch") }
      cancel("health_context_forgotten")
      onFiles({ try HealthQueryJournalStore().erase(identity.namespace, receipt: receipt) }) { Self.settle(promise, $0) }
    } catch { promise.reject(error) }
  }

  /// The account is gone, or nothing on the phone can say which connection's files are here.
  func eraseAccount(_ accountId: String, receipt: String, promise: Promise) {
    guard !accountId.isEmpty, accountId.utf8.count <= 200, !receipt.isEmpty, receipt.utf8.count <= 200 else {
      promise.reject(healthFailure("health_purge_mismatch")); return
    }
    cancel("health_context_forgotten")
    onFiles({ try HealthQueryJournalStore().eraseAccount(accountId, receipt: receipt) }) { Self.settle(promise, $0) }
  }

  /// The person signed out. What was read but not sent does not stay behind.
  func withholdPages(_ accountId: String, promise: Promise) {
    onFiles({ try HealthQueryJournalStore().withholdPages(of: accountId) }) { Self.settle(promise, $0) }
  }

  /// The read whose page is saved here but not yet confirmed by the server. Every other read waits for it.
  func waiting(identity raw: [String: Any], promise: Promise) {
    do {
      let identity = try Self.decodeIdentity(raw)
      onFiles({ () throws -> HealthQueryContext? in
        try HealthQueryJournalStore().load(identity.namespace).streams.values.first(where: { $0.prepared != nil })?.context
      }) { result in
        switch result {
        case .success(let context):
          promise.resolve(context.map { ["type": $0.type, "from": $0.from, "to": $0.to] as [String: Any] })
        case .failure(let error): promise.reject(error)
        }
      }
    } catch { promise.reject(error) }
  }

  private static func settle(_ promise: Promise, _ result: Result<Void, Error>) {
    switch result {
    case .success: promise.resolve(nil)
    case .failure(let error): promise.reject(error)
    }
  }

  func query(_ raw: [String: Any], promise: Promise) {
    do {
      guard !isQueryInFlight else { throw healthFailure("health_busy") }
      guard let binding else { throw healthFailure("health_context_unbound") }
      let input = try healthDecode(raw, keys: ["type", "from", "to", "anchor", "limit"], as: HealthQueryInput.self)
      let context = binding.context
      guard input.type == context.type, input.from == context.from, input.to == context.to,
        input.limit >= 1, input.limit <= 100 else { throw healthFailure("health_query_mismatch") }
      let journalId = binding.journalId, started = epoch
      opening = true
      onFiles({ try Self.position(context, journalId: journalId, input: input) }) { [weak self] result in
        guard let self, self.epoch == started else { promise.reject(healthFailure("health_cancelled")); return }
        self.opening = false
        switch result {
        case .success(.page(let page)): promise.resolve(page)
        case .success(.scan(let journal, let stream)): self.start(input, context: context, journal: journal, stream: stream, promise: promise)
        case .failure(let error): promise.reject(error)
        }
      }
    } catch { promise.reject(error) }
  }

  private static func position(_ context: HealthQueryContext, journalId: String, input: HealthQueryInput) throws -> HealthQueryOpening {
    let store = try HealthQueryJournalStore()
    var journal = try store.load(context.namespace)
    guard journal.journalId == journalId, var stream = journal.streams[context.contextId],
      stream.context.matches(context), stream.cursor == input.anchor else { throw healthFailure("health_checkpoint_mismatch") }
    guard !journal.streams.contains(where: { $0.key != context.contextId && $0.value.prepared != nil }) else {
      throw healthFailure("health_pending_other_context")
    }
    if var prepared = stream.prepared {
      guard prepared.withheld != true else { throw healthFailure("health_reconciliation_required") }
      let index = prepared.acknowledgedThrough + 1
      guard prepared.limit == input.limit, index >= 0, index < prepared.pages.count,
        prepared.pages[index].inputCursor == input.anchor else { throw healthFailure("health_replay_mismatch") }
      if prepared.issuedThrough < index {
        prepared.issuedThrough = index
        stream.prepared = prepared
        journal.streams[context.contextId] = stream
        _ = try store.save(journal, expectedSerial: journal.serial)
      }
      return .page(try healthObject(prepared.pages[index].output))
    }
    return .scan(journal, stream)
  }

  private func start(_ input: HealthQueryInput, context: HealthQueryContext, journal: HealthJournal, stream: HealthStreamJournal, promise: Promise) {
    var started: HealthQueryRun?
    do {
      let operation = try HealthQueryRun(epoch: epoch, context: context, promise: promise, input: input, baseline: journal, stream: stream)
      started = operation
      run = operation
      let deadline = DispatchWorkItem { [weak self, weak operation] in
        guard let self, let operation else { return }
        self.finish(operation, error: healthFailure("health_query_timeout"))
      }
      operation.deadline = deadline
      DispatchQueue.main.asyncAfter(deadline: .now() + 120, execute: deadline)
      try scan(operation)
    } catch {
      if let operation = started { finish(operation, error: error) }
      else { promise.reject(error) }
    }
  }

  private func current(_ operation: HealthQueryRun) -> Bool {
    run?.id == operation.id && epoch == operation.epoch && binding?.context == operation.context
  }

  private func finish(_ operation: HealthQueryRun, error: Error) {
    guard current(operation) else { return }
    let query = operation.activeQuery
    operation.activeQuery = nil
    if let query { healthStore().stop(query) }
    operation.deadline?.cancel()
    run = nil
    operation.promise.reject(error)
  }

  private func predicate(_ context: HealthQueryContext) throws -> NSPredicate {
    HKQuery.predicateForSamples(withStart: try healthDate(context.from), end: try healthDate(context.to),
      options: context.type == "sleep" ? [] : .strictStartDate)
  }

  private func scan(_ operation: HealthQueryRun) throws {
    guard current(operation) else { return }
    guard operation.rounds < 201 else { throw healthFailure("health_scan_capacity") }
    operation.rounds += 1
    let query = HKAnchoredObjectQuery(type: try HealthBucketBuilder.sampleType(operation.context.type),
      predicate: try predicate(operation.context), anchor: operation.anchor, limit: 256) { [weak self] _, samples, deletions, anchor, error in
      DispatchQueue.main.async {
        guard let self, self.current(operation) else { return }
        operation.activeQuery = nil
        do {
          guard error == nil, let samples, let deletions, let anchor else { throw healthFailure("health_read_failed") }
          guard samples.count + deletions.count <= HealthQueryLimits.members - operation.scanned else { throw healthFailure("health_scan_capacity") }
          operation.scanned += samples.count + deletions.count
          for deleted in deletions {
            let id = deleted.uuid.uuidString.lowercased()
            operation.deleted.insert(id)
            if let previous = operation.members.removeValue(forKey: id) {
              operation.dirty.formUnion(previous.buckets)
            } else if operation.known == nil, operation.published.contains(id) {
              throw healthFailure("health_unknown_deletion")
            }
            // Otherwise this window never published it. A deletion carries no date, so it may belong to other days.
          }
          for sample in samples {
            let id = sample.uuid.uuidString.lowercased()
            guard !operation.deleted.contains(id) else { throw healthFailure("health_sample_conflict") }
            let buckets = try HealthBucketBuilder.buckets(sample, context: operation.context)
            let member = HealthMember(buckets: buckets.map(\.key), metrics: try HealthBucketBuilder.metrics(sample, type: operation.context.type))
            if let previous = operation.members[id] { operation.dirty.formUnion(previous.buckets) }
            operation.members[id] = member
            operation.oldest = min(operation.oldest ?? sample.endDate, sample.endDate)
            for bucket in buckets {
              operation.buckets[bucket.key] = bucket; operation.dirty.insert(bucket.key)
              guard operation.buckets.count <= HealthQueryLimits.bucketSamples else { throw healthFailure("health_bucket_capacity") }
            }
          }
          let otherMembers = operation.baseline.streams.filter { $0.key != operation.context.contextId }.values.reduce(0) { $0 + $1.members.count }
          guard operation.members.count + otherMembers <= HealthQueryLimits.members else { throw healthFailure("health_member_capacity") }
          operation.anchor = anchor
          if !samples.isEmpty || !deletions.isEmpty { try self.scan(operation) }
          else {
            if let known = operation.known { try operation.settleAbsent(known) }
            for (id, member) in operation.members {
              for bucket in member.buckets { operation.expectedByBucket[bucket, default: []].insert(id) }
            }
            try self.recompute(operation, keys: operation.dirty.sorted(), index: 0)
          }
        } catch { self.finish(operation, error: error) }
      }
    }
    operation.activeQuery = query
    healthStore().execute(query)
  }

  // The change list no longer matches what is there. The person may have allowed this type later, so older samples
  // appeared without being listed, or a deletion record expired, which Apple says they do. Read the whole window once
  // more from the beginning: it lists every sample this phone can see.
  private func readAgain(_ operation: HealthQueryRun) throws {
    guard !operation.again else { throw healthFailure("health_store_changed") }
    operation.again = true
    operation.readWhole()
    try scan(operation)
  }

  private func recompute(_ operation: HealthQueryRun, keys: [String], index: Int) throws {
    guard current(operation) else { return }
    guard index < keys.count else { try verifyStable(operation); return }
    guard keys.count <= HealthQueryLimits.bucketSamples, let bucket = operation.buckets[keys[index]] else {
      throw healthFailure("health_bucket_capacity")
    }
    let expected = operation.expectedByBucket[bucket.key] ?? []
    let filter: NSPredicate
    if let id = bucket.workoutId, let uuid = UUID(uuidString: id) {
      filter = HKQuery.predicateForObject(with: uuid)
    } else {
      filter = HKQuery.predicateForSamples(withStart: try healthDate(bucket.start), end: try healthDate(bucket.end),
        options: bucket.type == "sleep" ? [] : .strictStartDate)
    }
    let query = HKSampleQuery(sampleType: try HealthBucketBuilder.sampleType(bucket.type), predicate: filter,
      limit: HealthQueryLimits.bucketSamples + 1, sortDescriptors: nil) { [weak self] _, results, error in
      DispatchQueue.main.async {
        guard let self, self.current(operation) else { return }
        operation.activeQuery = nil
        do {
          guard error == nil, let results else { throw healthFailure("health_read_failed") }
          guard results.count <= HealthQueryLimits.bucketSamples else { throw healthFailure("health_bucket_capacity") }
          let samples = try results.filter {
            try HealthBucketBuilder.buckets($0, context: operation.context).contains(where: { $0.key == bucket.key })
          }
          let seen = Set(samples.map { $0.uuid.uuidString.lowercased() })
          guard seen.count == samples.count else { throw healthFailure("health_sample_conflict") }
          guard seen == expected else { try self.readAgain(operation); return }
          let values = try HealthBucketBuilder.values(samples, bucket: bucket)
          var contributors: [String: [String]] = [:]
          for sample in samples {
            let id = sample.uuid.uuidString.lowercased()
            let metrics = try HealthBucketBuilder.metrics(sample, type: bucket.type)
            guard operation.members[id]?.metrics == metrics else { throw healthFailure("health_sample_conflict") }
            for metric in metrics { contributors[metric, default: []].append(id) }
          }
          try self.appendUnit(operation, bucket: bucket, values: values, contributors: contributors)
          try self.recompute(operation, keys: keys, index: index + 1)
        } catch { self.finish(operation, error: error) }
      }
    }
    operation.activeQuery = query
    healthStore().execute(query)
  }

  private func appendUnit(_ operation: HealthQueryRun, bucket: HealthBucket, values: [HealthValue],
                          contributors: [String: [String]]) throws {
    let previous = operation.ledger[bucket.key]
    // Loss of access is indistinguishable from missing data. Only explicit deletion
    // of every absent known contributor can justify retiring a published metric.
    if let previous, !previous.retired {
      let survivors = Set(contributors.values.flatMap { $0 })
      for id in Set(previous.contributors.values.flatMap { $0 }).subtracting(survivors) {
        guard operation.deleted.contains(id) else { throw healthFailure("health_missing_survivors") }
      }
    }
    // The same samples always add up to the same values, so there is nothing new to send.
    if let previous, !previous.retired, previous.contributors == contributors.mapValues({ $0.sorted() }) { return }
    let metrics = values.map(\.metric)
    if values.isEmpty && (previous == nil || previous?.retired == true) { return }
    guard operation.revision < HealthQueryLimits.revision else { throw healthFailure("health_revision_exhausted") }
    operation.revision += 1
    let revision = HealthRevision(token: "hk1:" + operation.baseline.journalId + ":" + String(operation.revision), order: operation.revision)
    let removed = Set(previous?.metrics ?? []).subtracting(metrics)
    let retire = previous != nil && previous?.retired == false && !removed.isEmpty
    var tombstones: [HealthTombstone] = []
    if retire, let previous {
      let old = "hk1:" + bucket.key + ":" + previous.incarnation
      tombstones = previous.metrics.sorted().map { HealthTombstone(id: old + ":" + $0, revision: revision) }
    }
    let incarnation = previous == nil || previous?.retired == true || retire ? UUID().uuidString.lowercased() : previous!.incarnation
    let record: HealthRecord? = values.isEmpty ? nil : HealthRecord(id: "hk1:" + bucket.key + ":" + incarnation,
      kind: bucket.type == "workouts" ? "workout" : "daily", type: bucket.type, day: bucket.day, zone: operation.context.timeZone,
      start: bucket.start, end: bucket.end, sourceBundleId: bucket.sourceBundleId, sourceName: bucket.sourceName,
      deviceModel: bucket.deviceModel, algorithm: nil, originalId: bucket.workoutId, revision: revision,
      quality: "unknown", values: values)
    operation.ledger[bucket.key] = HealthBucketLedger(incarnation: incarnation, metrics: metrics,
      contributors: contributors.mapValues { $0.sorted() }, retired: values.isEmpty)
    guard operation.ledger.count <= HealthQueryLimits.bucketSamples else { throw healthFailure("health_bucket_capacity") }
    operation.units.append(HealthPageUnit(record: record, tombstones: tombstones))
  }

  private func verifyStable(_ operation: HealthQueryRun) throws {
    guard current(operation) else { return }
    let query = HKAnchoredObjectQuery(type: try HealthBucketBuilder.sampleType(operation.context.type),
      predicate: try predicate(operation.context), anchor: operation.anchor, limit: 1) { [weak self] _, samples, deletions, anchor, error in
      DispatchQueue.main.async {
        guard let self, self.current(operation) else { return }
        operation.activeQuery = nil
        do {
          guard error == nil, let samples, let deletions, let anchor else { throw healthFailure("health_read_failed") }
          guard samples.isEmpty, deletions.isEmpty else { throw healthFailure("health_store_changed") }
          operation.anchor = anchor
          try self.persist(operation)
        } catch { self.finish(operation, error: error) }
      }
    }
    operation.activeQuery = query
    healthStore().execute(query)
  }

  // Nothing to send, so the server's position stays where it is. The one in Apple Health can still have moved, and is
  // saved so that the same changes are not gone through again every time.
  private func unchanged(_ operation: HealthQueryRun, cursor: String, stream: HealthStreamJournal) throws {
    let page = HealthPage(records: [], tombstones: [], anchor: cursor, more: false, logicalBucketsComplete: true)
    let result = try healthObject(page), held = operation.held
    if stream.anchor == held.anchor, stream.wholeAt == held.wholeAt, stream.members == held.members, stream.buckets == held.buckets {
      operation.deadline?.cancel()
      run = nil
      operation.promise.resolve(result)
      return
    }
    var journal = operation.baseline
    journal.streams[operation.context.contextId] = stream
    save(journal, for: operation, result: result)
  }

  private func save(_ journal: HealthJournal, for operation: HealthQueryRun, result: [String: Any]) {
    onFiles({ _ = try HealthQueryJournalStore().save(journal, expectedSerial: journal.serial) }) { [weak self] saved in
      // If it was cancelled meanwhile, its promise is already settled and the saved page is offered again next time.
      guard let self, self.current(operation) else { return }
      if case .failure(let error) = saved { self.finish(operation, error: error); return }
      operation.deadline?.cancel()
      self.run = nil
      operation.promise.resolve(result)
    }
  }

  private func persist(_ operation: HealthQueryRun) throws {
    guard current(operation), let anchor = operation.anchor else { throw healthFailure("health_cancelled") }
    let anchorData = try NSKeyedArchiver.archivedData(withRootObject: anchor, requiringSecureCoding: true)
    guard anchorData.count <= 64 * 1024 else { throw healthFailure("health_anchor_invalid") }
    var stream = operation.held
    // A read that started without a position, or was made to, went through the whole window.
    if operation.known != nil || stream.anchor == nil { stream.wholeAt = Date() }
    if operation.units.isEmpty, let cursor = operation.input.anchor {
      // The first read of a window is always sent, even when empty, because the next window can only follow one the
      // server has confirmed.
      stream.anchor = anchorData
      stream.members = operation.members
      stream.buckets = operation.buckets
      try unchanged(operation, cursor: cursor, stream: stream)
      return
    }
    var groups: [[HealthPageUnit]] = []
    var group: [HealthPageUnit] = []
    var records = 0, size = 0, bytes = 0
    for unit in operation.units {
      let recordCount = unit.record == nil ? 0 : 1, unitBytes = try unit.bytes()
      if !group.isEmpty && (records + recordCount > operation.input.limit || size + unit.size > 500
        || bytes + unitBytes > HealthQueryLimits.pageBytes) {
        groups.append(group); group = []; records = 0; size = 0; bytes = 0
      }
      group.append(unit); records += recordCount; size += unit.size; bytes += unitBytes
    }
    if !group.isEmpty || groups.isEmpty { groups.append(group) }
    guard groups.count <= HealthQueryLimits.pages else { throw healthFailure("health_page_capacity") }
    var cursor = operation.input.anchor
    var pages: [HealthPreparedPage] = []
    for (index, units) in groups.enumerated() {
      let next = "hk1:" + operation.baseline.journalId + ":" + UUID().uuidString.lowercased()
      let page = HealthPage(records: units.compactMap(\.record), tombstones: units.flatMap(\.tombstones),
        anchor: next, more: index < groups.count - 1, logicalBucketsComplete: true)
      pages.append(HealthPreparedPage(inputCursor: cursor, output: page))
      cursor = next
    }
    var journal = operation.baseline
    journal.revision = operation.revision
    stream.prepared = HealthPreparedBatch(limit: operation.input.limit, issuedThrough: 0, acknowledgedThrough: -1,
      pages: pages, anchor: anchorData, members: operation.members, buckets: operation.buckets, ledger: operation.ledger)
    journal.streams[operation.context.contextId] = stream
    save(journal, for: operation, result: try healthObject(pages[0].output))
  }

  private static func decodeIdentity(_ input: [String: Any]) throws -> HealthQueryIdentity {
    try healthDecode(input, keys: ["accountId", "connectionId", "generation", "deviceGeneration"], as: HealthQueryIdentity.self)
  }

  private static func decodeContext(_ input: [String: Any]) throws -> HealthQueryContext {
    let context = try healthDecode(input, keys: ["accountId", "sessionGeneration", "connectionId", "generation", "deviceGeneration",
      "type", "from", "to", "timeZone", "normalizationVersion"], as: HealthQueryContext.self)
    try context.validate()
    return context
  }

  private static func decodeCheckpoint(_ input: [String: Any], context: HealthQueryContext) throws -> HealthServerCheckpoint {
    let checkpoint = try healthDecode(input, keys: ["stream", "cursor"], as: HealthServerCheckpoint.self)
    guard checkpoint.stream == context.stream, checkpoint.cursor == nil || (checkpoint.cursor!.utf8.count <= 200 && !checkpoint.cursor!.isEmpty) else {
      throw healthFailure("health_checkpoint_mismatch")
    }
    return checkpoint
  }

  private static func receipt(_ journal: HealthJournal, context: HealthQueryContext) -> [String: Any] {
    ["version": 1, "context": try! healthObject(context), "contextId": context.contextId, "journalId": journal.journalId,
     "journalSerial": journal.serial, "revisionOrder": journal.revision, "stream": context.stream,
     "cursor": journal.streams[context.contextId]!.cursor.map { $0 as Any } ?? NSNull()]
  }
}
