// Oxlint JS plugin with the HexaBlock domain rules.
import { definePlugin, defineRule } from 'vite-plus/lint/plugins';

const BANNED_OBJECTS = ['Math', 'Date', 'performance', 'crypto'];

// The banned member of each banned object, with the message of the rule for it.
const BANNED_PROPERTIES = {
  Math: { random: 'mathRandom' },
  Date: { now: 'dateNow' },
  performance: { now: 'performanceNow' },
  crypto: { randomUUID: 'cryptoRandomUUID', getRandomValues: 'cryptoGetRandomValues' },
};

// Removes the wrappers, such as parentheses or an optional chain, that hide an expression.
function unwrapExpression(node) {
  while (
    node !== null &&
    node !== undefined &&
    (node.type === 'ParenthesizedExpression' || node.type === 'ChainExpression')
  ) {
    node = node.expression;
  }
  return node;
}

// Tells the name of a key that the source fixes, as `random`, `['random']` or `{ ['random']: r }`.
// Returns null for a key that the code builds at run time.
function staticKeyName(key, computed) {
  if (key === null || key === undefined) return null;
  if (computed) {
    return key.type === 'Literal' && typeof key.value === 'string' ? key.value : null;
  }
  return key.type === 'Identifier' ? key.name : null;
}

// Tells which banned object an expression names, or null: `Math` itself, or the same
// object through `globalThis`, as `globalThis.Math` or `globalThis['Math']`.
function resolveBannedObject(node) {
  node = unwrapExpression(node);
  if (node === null || node === undefined) return null;
  if (node.type === 'Identifier' && BANNED_OBJECTS.includes(node.name)) return node.name;
  if (node.type === 'MemberExpression') {
    const object = unwrapExpression(node.object);
    if (object !== null && object.type === 'Identifier' && object.name === 'globalThis') {
      const property = staticKeyName(node.property, node.computed);
      if (property !== null && BANNED_OBJECTS.includes(property)) return property;
    }
  }
  return null;
}

// Domain and application code get time from an injected clock and randomness
// from an injected, seeded source. Then games are reproducible and testable.
const noAmbientNondeterminism = defineRule({
  meta: {
    type: 'problem',
    messages: {
      mathRandom:
        'Domain and application code must not use Math.random. Inject a seeded random source.',
      dateNow: 'Domain and application code must not use Date.now. Inject a clock.',
      newDate:
        'Domain and application code must not call new Date() without arguments. Inject a clock.',
      performanceNow: 'Domain and application code must not use performance.now. Inject a clock.',
      cryptoRandomUUID:
        'Domain and application code must not use crypto.randomUUID. Inject an ID generator.',
      cryptoGetRandomValues:
        'Domain and application code must not use crypto.getRandomValues. Inject a seeded random source.',
      dateCall: 'Domain and application code must not call Date(). Inject a clock.',
    },
  },
  create(context) {
    return {
      MemberExpression(node) {
        const object = resolveBannedObject(node.object);
        if (object === null) return;
        const messageId = BANNED_PROPERTIES[object][staticKeyName(node.property, node.computed)];
        if (messageId !== undefined) {
          context.report({ node, messageId });
        }
      },
      VariableDeclarator(node) {
        const object = resolveBannedObject(node.init);
        if (object === null || node.id.type !== 'ObjectPattern') return;
        for (const property of node.id.properties) {
          if (property.type !== 'Property') continue;
          const messageId =
            BANNED_PROPERTIES[object][staticKeyName(property.key, property.computed)];
          if (messageId !== undefined) {
            context.report({ node: property, messageId });
          }
        }
      },
      CallExpression(node) {
        if (resolveBannedObject(node.callee) === 'Date') {
          context.report({ node, messageId: 'dateCall' });
        }
      },
      NewExpression(node) {
        if (resolveBannedObject(node.callee) === 'Date' && node.arguments.length === 0) {
          context.report({ node, messageId: 'newDate' });
        }
      },
    };
  },
});

// Tells if a key names `deliverTo`, as the identifier `deliverTo` or the text `'deliverTo'`.
function isDeliveryKey(key, computed) {
  if (!computed && key.type === 'Identifier') return key.name === 'deliverTo';
  return key.type === 'Literal' && key.value === 'deliverTo';
}

// Tells if a member expression names `deliverTo`, as `score.deliverTo` or `score['deliverTo']`.
function namesDelivery(node) {
  return isDeliveryKey(node.property, node.computed);
}

// Tells if a property of an object pattern takes `deliverTo`, as `{ deliverTo }` or `{ deliverTo: d }`.
function takesDelivery(property) {
  return property.type === 'Property' && isDeliveryKey(property.key, property.computed);
}

// A value object keeps its value private and delivers it to a receiver of the edge.
// Domain and application code compare with equals() or call a business operation.
// A reference without a call counts too, because bind() and call() make the call later.
// A destructuring counts too, because `const { deliverTo } = score` takes the same reference.
// The declaration of the operation in a value object is not a member expression or a pattern.
// The rule cannot see a key that the code builds at run time: `x[n]`, `Reflect.get` or a template literal.
const noDeliveryCall = defineRule({
  meta: {
    type: 'problem',
    messages: {
      deliveryCall:
        'Domain and application code must not call deliverTo. Compare with equals() or call a business operation. Only an adapter receives the value.',
    },
  },
  create(context) {
    return {
      MemberExpression(node) {
        if (namesDelivery(node)) {
          context.report({ node, messageId: 'deliveryCall' });
        }
      },
      ObjectPattern(node) {
        for (const property of node.properties) {
          if (takesDelivery(property)) {
            context.report({ node: property, messageId: 'deliveryCall' });
          }
        }
      },
    };
  },
});

export default definePlugin({
  meta: { name: 'hexablock' },
  rules: {
    'no-ambient-nondeterminism': noAmbientNondeterminism,
    'no-delivery-call': noDeliveryCall,
  },
});
