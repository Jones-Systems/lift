// A static audit of the code that runs on Reanimated's UI thread. An animation completion callback, an animated
// style, a reaction and a gesture handler that has not been pinned to the JS thread are all worklets. A worklet may
// call other worklets, Reanimated's own functions and `Math`; it may hand a plain JS function and plain values to
// `scheduleOnRN`. Calling any other function (a `useCallback` closure, a setter, a helper) throws "Tried to
// synchronously call a Remote Function" on a device, and so does computing an argument of `scheduleOnRN` with a
// call, because the argument is evaluated on the UI thread. The Jest mock runs every callback on the JS thread, so
// that mistake only shows up on a device. This reads the source and reports it where the tests can see it.
const ts = require('typescript') as typeof import('typescript');

const ANIMATION_CALLBACK = new Set(['withTiming', 'withSpring', 'withDecay']);
const WORKLET_HOOKS = new Set(['useAnimatedStyle', 'useDerivedValue', 'useAnimatedReaction', 'useAnimatedProps']);
const GESTURE_HANDLERS = new Set([
  'onBegin', 'onStart', 'onUpdate', 'onChange', 'onEnd', 'onFinalize', 'onTouchesDown', 'onTouchesMove', 'onTouchesUp', 'onTouchesCancelled',
]);
const BRIDGES = new Set(['scheduleOnRN', 'scheduleOnUI', 'runOnJS', 'runOnUI']);

type FunctionNode = import('typescript').ArrowFunction | import('typescript').FunctionExpression | import('typescript').FunctionDeclaration;

function parse(source: string, fileName: string) {
  return ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}

function isFunction(node: import('typescript').Node): node is FunctionNode {
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node);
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
  const visit = (node: import('typescript').Node) => {
    if (ts.isFunctionDeclaration(node) && node.name && hasWorkletDirective(node)) names.push(node.name.text);
    ts.forEachChild(node, visit);
  };
  visit(parse(source, fileName));
  return names;
}

/** The method names called along a chain such as `Gesture.Pan().runOnJS(true).onEnd(fn)`, and whether it starts at `Gesture`. */
function chainOf(call: import('typescript').CallExpression): { names: string[]; fromGesture: boolean; pinnedToJs: boolean } {
  const names: string[] = [];
  let pinnedToJs = false;
  let fromGesture = false;
  let node: import('typescript').Expression = call;
  while (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    const name = node.expression.name.text;
    names.push(name);
    if (name === 'runOnJS' && node.arguments[0]?.kind === ts.SyntaxKind.TrueKeyword) pinnedToJs = true;
    const target: import('typescript').Expression = node.expression.expression;
    if (ts.isIdentifier(target) && target.text === 'Gesture') fromGesture = true;
    node = target;
  }
  return { names, fromGesture, pinnedToJs };
}

function calleeText(node: import('typescript').CallExpression, file: import('typescript').SourceFile): string {
  return node.expression.getText(file);
}

/**
 * Reports each call a UI-thread callback makes that a device would refuse, as `file:line  message`.
 * `workletNames` are project functions marked 'worklet' (callable from a worklet); Reanimated's own imports always are.
 */
export function auditUiCallbacks(source: string, fileName: string, workletNames: ReadonlySet<string>): string[] {
  const file = parse(source, fileName);
  const reanimated = new Set<string>();
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)
      && statement.moduleSpecifier.text === 'react-native-reanimated' && statement.importClause?.namedBindings
      && ts.isNamedImports(statement.importClause.namedBindings)) {
      for (const element of statement.importClause.namedBindings.elements) reanimated.add(element.name.text);
    }
  }
  const local = new Set<string>(workletFunctionNames(source, fileName));
  const problems: string[] = [];
  const report = (node: import('typescript').Node, message: string) => {
    const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
    problems.push(`${fileName}:${line + 1}  ${message}`);
  };

  const allowedCallee = (text: string): boolean => (
    text.startsWith('Math.') || reanimated.has(text) || workletNames.has(text) || local.has(text)
  );

  const checkBody = (fn: FunctionNode) => {
    const visit = (node: import('typescript').Node) => {
      if (node !== fn && isFunction(node)) return; // nested functions are checked when they are themselves entry points
      if (ts.isCallExpression(node)) {
        const text = calleeText(node, file);
        if (BRIDGES.has(text)) {
          const [first, ...rest] = node.arguments;
          if (first && ts.isCallExpression(first)) report(first, `${text}() takes a function, but the first argument is computed by a call on the UI thread`);
          for (const argument of rest) {
            const offending = containsCall(argument);
            if (offending) report(offending, `${calleeText(offending, file)}() is called on the UI thread to compute an argument of ${text}(); compute it on the JS thread before the animation starts`);
          }
          // The bridged arguments were checked; do not descend into them as UI-thread calls.
          return;
        }
        if (!allowedCallee(text)) report(node, `${text}() is not a worklet but is called inside a UI-thread callback`);
      }
      ts.forEachChild(node, visit);
    };
    if (fn.body) visit(fn.body);
  };

  const containsCall = (node: import('typescript').Node): import('typescript').CallExpression | null => {
    let found: import('typescript').CallExpression | null = null;
    const visit = (child: import('typescript').Node) => {
      if (found || isFunction(child)) return;
      if (ts.isCallExpression(child)) { found = child; return; }
      ts.forEachChild(child, visit);
    };
    visit(node);
    return found;
  };

  const entryPoints = new Set<FunctionNode>();
  const visit = (node: import('typescript').Node) => {
    if (isFunction(node) && hasWorkletDirective(node)) entryPoints.add(node);
    if (ts.isCallExpression(node)) {
      if (ts.isIdentifier(node.expression)) {
        const name = node.expression.text;
        if (ANIMATION_CALLBACK.has(name)) {
          const last = node.arguments[node.arguments.length - 1];
          if (last && isFunction(last)) entryPoints.add(last);
        }
        if (WORKLET_HOOKS.has(name)) for (const argument of node.arguments) if (isFunction(argument)) entryPoints.add(argument);
      } else if (ts.isPropertyAccessExpression(node.expression) && GESTURE_HANDLERS.has(node.expression.name.text)) {
        const chain = chainOf(node);
        if (chain.fromGesture && !chain.pinnedToJs) for (const argument of node.arguments) if (isFunction(argument)) entryPoints.add(argument);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  for (const fn of entryPoints) checkBody(fn);
  return problems;
}
