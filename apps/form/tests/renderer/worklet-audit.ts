// A static audit of the code that runs on Reanimated's UI thread. An animation completion callback, an animated
// style, a reaction, a frame callback, a scroll handler, a function handed to `runOnUI`/`scheduleOnUI` and a gesture
// handler that has not been pinned to the JS thread are all worklets. A worklet may call other worklets, Reanimated's
// own functions and `Math`; it may hand a plain JS function and plain values to `scheduleOnRN`. Calling any other
// function (a `useCallback` closure, a setter, a helper) throws "Tried to synchronously call a Remote Function" on a
// device, and so does computing an argument of `scheduleOnRN` with a call, because the argument is evaluated on the UI
// thread. The Jest mock runs every callback on the JS thread, so that mistake only shows up on a device. This reads
// the source and reports it where the tests can see it.
//
// What it covers: a callback written inline, or passed by name when the name is declared in the same file. What it
// cannot see it reports as such instead of passing it: a callback that is imported, returned by a hook, read from a
// property or chosen by an expression. What it does not do: look inside functions nested in a callback, check what a
// callback captures, or know whether a function imported from another module is a worklet beyond the 'worklet'
// directives the caller hands it. Passing it is necessary for a device to accept the code, not sufficient.
const ts = require('typescript') as typeof import('typescript');

type Node = import('typescript').Node;
type Call = import('typescript').CallExpression;
type Expression = import('typescript').Expression;
type FunctionNode =
  | import('typescript').ArrowFunction
  | import('typescript').FunctionExpression
  | import('typescript').FunctionDeclaration
  | import('typescript').MethodDeclaration;

/** Where each API takes a function that will run on the UI thread: the positions of those arguments. */
const UI_FUNCTION_ARGUMENTS = new Map<string, readonly number[]>([
  ['withTiming', [2]], ['withSpring', [2]], ['withDecay', [1]], ['withRepeat', [3]],
  ['useAnimatedStyle', [0]], ['useDerivedValue', [0]], ['useAnimatedReaction', [0, 1]], ['useAnimatedProps', [0]],
  ['useFrameCallback', [0]], ['useAnimatedScrollHandler', [0]],
  ['runOnUI', [0]], ['scheduleOnUI', [0]],
]);
const GESTURE_HANDLERS = new Set([
  'onBegin', 'onStart', 'onUpdate', 'onChange', 'onEnd', 'onFinalize', 'onTouchesDown', 'onTouchesMove', 'onTouchesUp', 'onTouchesCancelled',
]);
const BRIDGES = new Set(['scheduleOnRN', 'scheduleOnUI', 'runOnJS', 'runOnUI']);
const MODULES = new Set(['react-native-reanimated', 'react-native-worklets']);

function parse(source: string, fileName: string) {
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}

function isFunction(node: Node): node is FunctionNode {
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node);
}

/** The expression inside parentheses and type assertions: `(fn as Handler)` is `fn`. */
function unwrap(node: Expression): Expression {
  let current = node;
  while (ts.isParenthesizedExpression(current) || ts.isAsExpression(current) || ts.isNonNullExpression(current) || ts.isSatisfiesExpression(current)) {
    current = current.expression;
  }
  return current;
}

function hasWorkletDirective(node: FunctionNode): boolean {
  const body = node.body;
  return !!body && ts.isBlock(body) && body.statements.some(
    (statement) => ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression) && statement.expression.text === 'worklet',
  );
}

/** Names of the functions declared with a 'worklet' directive in `source`. */
export function workletFunctionNames(source: string, fileName = 'source.ts'): string[] {
  const names: string[] = [];
  const visit = (node: Node) => {
    if (ts.isFunctionDeclaration(node) && node.name && hasWorkletDirective(node)) names.push(node.name.text);
    ts.forEachChild(node, visit);
  };
  visit(parse(source, fileName));
  return names;
}

/** The method names called along a chain such as `Gesture.Pan().runOnJS(true).onEnd(fn)`, and whether it starts at `Gesture`. */
function chainOf(call: Call): { names: string[]; fromGesture: boolean; pinnedToJs: boolean } {
  const names: string[] = [];
  let pinnedToJs = false;
  let fromGesture = false;
  let node: Expression = call;
  while (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    const name = node.expression.name.text;
    names.push(name);
    if (name === 'runOnJS' && node.arguments[0]?.kind === ts.SyntaxKind.TrueKeyword) pinnedToJs = true;
    const target: Expression = node.expression.expression;
    if (ts.isIdentifier(target) && target.text === 'Gesture') fromGesture = true;
    node = target;
  }
  return { names, fromGesture, pinnedToJs };
}

/**
 * Reports each call a UI-thread callback makes that a device would refuse, as `file:line  message`.
 * `workletNames` are project functions marked 'worklet' (callable from a worklet); Reanimated's own imports always are.
 */
export function auditUiCallbacks(source: string, fileName: string, workletNames: ReadonlySet<string>): string[] {
  const file = parse(source, fileName);
  const reanimated = new Set<string>();
  /** `R` in `import * as R from 'react-native-reanimated'` and `Animated` in `import Animated from ...`. */
  const namespaces = new Set<string>();
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) || !MODULES.has(statement.moduleSpecifier.text)) continue;
    const clause = statement.importClause;
    if (!clause) continue;
    if (clause.name) namespaces.add(clause.name.text);
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text);
    if (bindings && ts.isNamedImports(bindings) && statement.moduleSpecifier.text === 'react-native-reanimated') {
      for (const element of bindings.elements) reanimated.add(element.name.text);
    }
  }
  const local = new Set<string>(workletFunctionNames(source, fileName));

  /** Functions declared in this file, by name, for a callback that is passed by name. */
  const declared = new Map<string, FunctionNode[]>();
  const declare = (name: string, fn: FunctionNode) => declared.set(name, [...(declared.get(name) ?? []), fn]);
  const collect = (node: Node) => {
    if (ts.isFunctionDeclaration(node) && node.name) declare(node.name.text, node);
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const initializer = unwrap(node.initializer);
      if (isFunction(initializer)) declare(node.name.text, initializer);
    }
    ts.forEachChild(node, collect);
  };
  collect(file);

  const found: { at: number; text: string }[] = [];
  const report = (node: Node, message: string) => {
    const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
    found.push({ at: node.getStart(file), text: `${fileName}:${line + 1}  ${message}` });
  };

  /** `withTiming` for `withTiming(...)` and for `R.withTiming(...)` when `R` is a Reanimated or Worklets import. */
  const apiName = (call: Call): string | null => {
    const callee = call.expression;
    if (ts.isIdentifier(callee)) return callee.text;
    if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && namespaces.has(callee.expression.text)) return callee.name.text;
    return null;
  };
  const calleeText = (call: Call): string => {
    const name = apiName(call);
    return name !== null && !ts.isIdentifier(call.expression) ? name : call.expression.getText(file);
  };
  const allowedCallee = (call: Call): boolean => {
    const text = calleeText(call);
    return text.startsWith('Math.') || reanimated.has(text) || workletNames.has(text) || local.has(text)
      || (apiName(call) !== null && UI_FUNCTION_ARGUMENTS.has(apiName(call) as string))
      || (ts.isPropertyAccessExpression(call.expression) && ts.isIdentifier(call.expression.expression) && namespaces.has(call.expression.expression.text));
  };
  const bridgeOf = (call: Call): string | null => {
    const name = apiName(call);
    return name !== null && BRIDGES.has(name) ? name : null;
  };

  const containsCall = (node: Node): Call | null => {
    let hit: Call | null = null;
    const visit = (child: Node) => {
      if (hit || isFunction(child)) return;
      if (ts.isCallExpression(child)) { hit = child; return; }
      ts.forEachChild(child, visit);
    };
    visit(node);
    return hit;
  };
  const checkArguments = (args: readonly Expression[], bridge: string) => {
    for (const argument of args) {
      const offending = containsCall(argument);
      if (offending) report(offending, `${calleeText(offending)}() is called on the UI thread to compute an argument of ${bridge}(); compute it on the JS thread before the animation starts`);
    }
  };

  const checkBody = (fn: FunctionNode) => {
    const visit = (node: Node) => {
      if (node !== fn && isFunction(node)) return; // nested functions are checked when they are themselves entry points
      if (ts.isCallExpression(node)) {
        // A curried bridge, `runOnJS(show)(row)`: the outer call's arguments are computed on the UI thread.
        const curried = ts.isCallExpression(node.expression) ? bridgeOf(node.expression) : null;
        if (curried) {
          const inner = node.expression as Call;
          if (inner.arguments[0] && ts.isCallExpression(inner.arguments[0])) report(inner.arguments[0], `${curried}() takes a function, but the argument is computed by a call on the UI thread`);
          checkArguments(node.arguments, curried);
          return;
        }
        const bridge = bridgeOf(node);
        if (bridge) {
          const [first, ...rest] = node.arguments;
          if (first && ts.isCallExpression(first)) report(first, `${bridge}() takes a function, but the first argument is computed by a call on the UI thread`);
          checkArguments(rest, bridge);
          // The bridged arguments were checked; do not descend into them as UI-thread calls.
          return;
        }
        if (!allowedCallee(node)) report(node, `${calleeText(node)}() is not a worklet but is called inside a UI-thread callback`);
      }
      ts.forEachChild(node, visit);
    };
    if (fn.body) visit(fn.body);
  };

  const entryPoints = new Set<FunctionNode>();
  /** Makes the function that `argument` stands for an entry point, or reports that it cannot be seen. */
  const addCallback = (argument: Expression, owner: string) => {
    const target = unwrap(argument);
    if (isFunction(target)) { entryPoints.add(target); return; }
    if (target.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(target) && target.text === 'undefined')) return;
    if (ts.isObjectLiteralExpression(target) && owner === 'useAnimatedScrollHandler') {
      for (const property of target.properties) {
        if (ts.isPropertyAssignment(property)) addCallback(property.initializer, owner);
        else if (ts.isMethodDeclaration(property)) entryPoints.add(property);
        else if (ts.isShorthandPropertyAssignment(property)) addCallback(property.name, owner);
      }
      return;
    }
    if (ts.isIdentifier(target) && declared.has(target.text)) {
      for (const fn of declared.get(target.text) as FunctionNode[]) entryPoints.add(fn);
      return;
    }
    const shown = target.getText(file).replace(/\s+/g, ' ');
    report(target, `${owner}() is given ${shown.length > 40 ? `${shown.slice(0, 37)}...` : shown} as a callback, which cannot be checked here: write it inline, or declare it as a function in this file`);
  };

  const visit = (node: Node) => {
    if (isFunction(node) && hasWorkletDirective(node)) entryPoints.add(node);
    if (ts.isCallExpression(node)) {
      const name = apiName(node);
      const positions = name === null ? undefined : UI_FUNCTION_ARGUMENTS.get(name);
      if (name !== null && positions) {
        for (const position of positions) {
          const argument = node.arguments[position];
          if (argument) addCallback(argument, name);
        }
      } else if (ts.isPropertyAccessExpression(node.expression) && GESTURE_HANDLERS.has(node.expression.name.text)) {
        const chain = chainOf(node);
        if (chain.fromGesture && !chain.pinnedToJs) for (const argument of node.arguments) addCallback(argument, node.expression.name.text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  for (const fn of entryPoints) checkBody(fn);

  const seen = new Set<string>();
  return found.sort((a, b) => a.at - b.at).filter(({ at, text }) => {
    const key = `${at}:${text}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(({ text }) => text);
}
