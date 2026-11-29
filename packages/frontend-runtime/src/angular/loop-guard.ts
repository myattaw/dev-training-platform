import ts from 'typescript';

/**
 * A TypeScript transformer that adds a check to every loop of the learner's
 * compiled code: `__pracstackLoop()` throws once the page has not yielded to
 * the event loop for a few seconds (preview/modules.ts), so an endless loop
 * stops with a clear error instead of freezing the preview (and, in browsers
 * that run the frame in the workspace's process, the workspace).
 *
 * The check costs a function call per iteration. Loops that await between
 * iterations never trip it (the page yields). Deep recursion already ends with
 * the engine's RangeError; Angular stops endless change detection (NG0103).
 */
export const LOOP_GUARD = '__pracstackLoop';

export const loopGuard: ts.TransformerFactory<ts.SourceFile> = (context) => {
  const f = context.factory;
  const check = () =>
    f.createExpressionStatement(
      f.createCallExpression(f.createIdentifier(LOOP_GUARD), undefined, []),
    );
  const guardBody = (body: ts.Statement): ts.Statement =>
    f.createBlock([check(), ...(ts.isBlock(body) ? body.statements : [body])], true);
  const visit = (node: ts.Node): ts.Node => {
    const n = ts.visitEachChild(node, visit, context);
    if (ts.isWhileStatement(n))
      return f.updateWhileStatement(n, n.expression, guardBody(n.statement));
    if (ts.isDoStatement(n)) return f.updateDoStatement(n, guardBody(n.statement), n.expression);
    if (ts.isForStatement(n))
      return f.updateForStatement(
        n,
        n.initializer,
        n.condition,
        n.incrementor,
        guardBody(n.statement),
      );
    if (ts.isForOfStatement(n))
      return f.updateForOfStatement(
        n,
        n.awaitModifier,
        n.initializer,
        n.expression,
        guardBody(n.statement),
      );
    if (ts.isForInStatement(n))
      return f.updateForInStatement(n, n.initializer, n.expression, guardBody(n.statement));
    return n;
  };
  return (sf) => ts.visitNode(sf, visit) as ts.SourceFile;
};
