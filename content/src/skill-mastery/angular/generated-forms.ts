import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs, type Rng } from '../generated';

/**
 * Generated versions of the reactive forms output questions (see ../generated.ts).
 * Each `render` simulates the rules of @angular/forms step by step (when
 * `valueChanges`, `statusChanges` and `events` emit, which values a group
 * reports, when async validators run, what `reset` restores), and the
 * explanation is built from the same steps. The build runs every program with
 * the real @angular/forms and fails if the simulation and Angular disagree.
 */

const tagged =
  (letter: string) =>
  (q: QuestionSource): QuestionSource => ({ ...q, id: q.id.replace('-gen-', `-gen-${letter}`) });

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const steps = (notes: readonly string[]): string => notes.map(capital).join('. ') + '.';

// ---------------------------------------------------------------- valueChanges on a control

type ControlOp =
  | { kind: 'set'; value: number }
  | { kind: 'silent'; value: number }
  | { kind: 'patch'; value: number }
  | { kind: 'reset' };

const VALUE_CHANGES_EXCLUDE = ['2\n4\nend 4', '10 2\n20 30'];

const controlOps = (r: Rng, start: number, length: number): ControlOp[] => {
  const values = [start, r.int(1, 9), r.int(1, 9), r.int(10, 20)];
  return Array.from({ length }, (): ControlOp => {
    const roll = r.int(0, 9);
    const value = r.pick(values);
    return roll < 4
      ? { kind: 'set', value }
      : roll < 7
        ? { kind: 'silent', value }
        : roll < 9
          ? { kind: 'patch', value }
          : { kind: 'reset' };
  });
};

// ---------------------------------------------------------------- a group's valueChanges

type GroupOp =
  | { kind: 'child'; name: 'a' | 'b'; value: number; silent: boolean }
  | { kind: 'patch'; a?: number; b?: number }
  | { kind: 'setValue'; a: number; b: number };

// ---------------------------------------------------------------- async validators

const TAKEN: readonly string[] = ['admin', 'root', 'guest', 'owner', 'system'];
const FREE: readonly string[] = ['ada', 'grace', 'linus', 'barbara', 'kenneth'];
const SHORT: readonly string[] = ['ab', 'x', 'al', 'ok'];

const asyncImports = (sync: boolean) =>
  `import { AbstractControl, FormControl${sync ? ', Validators' : ''} } from '@angular/forms';`;

export const reactiveFormsGenerated: readonly QuestionSource[] = [
  // A control: which writes reach valueChanges, and what reset() restores.
  ...generatedOutputs({
    family: 'ng-reactive-forms-value-changes',
    difficulty: 5,
    language: 'typescript',
    hints: [
      '`valueChanges` emits on every write, unless `emitEvent: false`, and never replays the starting value.',
    ],
    count: 7,
    exclude: VALUE_CHANGES_EXCLUDE,
    params: (r) => {
      const start = r.int(1, 9);
      const ops = controlOps(r, start, r.int(3, 5));
      // Every version has a silent write, and a repeated value or a reset as a second trap.
      if (!ops.some((o) => o.kind === 'silent')) return undefined;
      let value = start;
      let repeat = false;
      for (const o of ops) {
        if (o.kind === 'reset') continue;
        if (o.kind !== 'silent' && o.value === value) repeat = true;
        value = o.value;
      }
      if (!repeat && !ops.some((o) => o.kind === 'reset')) return undefined;
      return { start, ops, nonNullable: r.chance(0.4) };
    },
    render: ({ start, ops, nonNullable }) => {
      let value: number | null = start;
      const out: string[] = [];
      const notes: string[] = [];
      const lines = ops.map((o) => {
        switch (o.kind) {
          case 'set':
          case 'patch': {
            const call = `${o.kind === 'set' ? 'setValue' : 'patchValue'}(${o.value})`;
            notes.push(
              o.value === value
                ? `\`${call}\` emits ${o.value} even though the value is already ${o.value}`
                : `\`${call}\` emits ${o.value}`,
            );
            value = o.value;
            out.push(String(value));
            return `c.${call};`;
          }
          case 'silent':
            notes.push(`\`setValue(${o.value}, { emitEvent: false })\` changes the value silently`);
            value = o.value;
            return `c.setValue(${o.value}, { emitEvent: false });`;
          case 'reset':
            value = nonNullable ? start : null;
            notes.push(
              nonNullable
                ? `\`reset()\` restores the initial ${start} (the control is \`nonNullable\`) and emits it`
                : '`reset()` sets the value to `null` (without `nonNullable` the default is `null`) and emits it',
            );
            out.push(String(value));
            return 'c.reset();';
        }
      });
      out.push(`end ${String(value)}`);
      return {
        code: `import { FormControl } from '@angular/forms';

const c = new FormControl(${start}${nonNullable ? ', { nonNullable: true }' : ''});
c.valueChanges.subscribe((v) => console.log(v));
${lines.join('\n')}
console.log('end', c.value);`,
        output: out.join('\n'),
        why: `\`valueChanges\` does not replay the starting ${start}. ${steps(notes)}`,
      };
    },
  }).map(tagged('c')),

  // A group: one emission per write that reaches it, with the current value of every control.
  ...generatedOutputs({
    family: 'ng-reactive-forms-value-changes',
    difficulty: 5,
    language: 'typescript',
    hints: [
      'A child write bubbles up to the group; a group write updates its controls and emits once.',
    ],
    count: 7,
    exclude: VALUE_CHANGES_EXCLUDE,
    params: (r) => {
      const a = r.int(1, 9);
      const b = r.int(1, 9);
      const v = () => r.int(1, 40);
      const ops = Array.from({ length: r.int(3, 4) }, (): GroupOp => {
        const roll = r.int(0, 9);
        if (roll < 5)
          return { kind: 'child', name: r.pick(['a', 'b'] as const), value: v(), silent: roll < 2 };
        if (roll < 8)
          return r.chance(0.5)
            ? { kind: 'patch', a: v(), b: v() }
            : r.chance(0.5)
              ? { kind: 'patch', a: v() }
              : { kind: 'patch', b: v() };
        return { kind: 'setValue', a: v(), b: v() };
      });
      const groupWrite = ops.some(
        (o) => o.kind !== 'child' && o.a !== undefined && o.b !== undefined,
      );
      // A two-control group write emits only once.
      if (!groupWrite) return undefined;
      // A silent write must show up in a later emission (before that control is written again).
      const writes = (o: GroupOp, name: 'a' | 'b') =>
        o.kind === 'child' ? o.name === name : o[name] !== undefined;
      const visible = ops.some((o, i) => {
        if (o.kind !== 'child' || !o.silent) return false;
        for (const next of ops.slice(i + 1)) {
          if (next.kind === 'child' && next.silent) {
            if (next.name === o.name) return false;
            continue;
          }
          return !writes(next, o.name);
        }
        return false;
      });
      const silentCount = ops.filter((o) => o.kind === 'child' && o.silent).length;
      if (!visible || silentCount > 2) return undefined;
      return { a, b, ops };
    },
    render: ({ a: a0, b: b0, ops }) => {
      const state = { a: a0, b: b0 };
      const out: string[] = [];
      const notes: string[] = [];
      const lines = ops.map((o) => {
        if (o.kind === 'child') {
          state[o.name] = o.value;
          if (o.silent) {
            notes.push(
              `\`${o.name}.setValue(${o.value}, { emitEvent: false })\` changes \`${o.name}\` without an emission, from it or from the group`,
            );
            return `form.controls.${o.name}.setValue(${o.value}, { emitEvent: false });`;
          }
          out.push(`${state.a} ${state.b}`);
          notes.push(`\`${o.name}.setValue(${o.value})\` bubbles up: \`${state.a} ${state.b}\``);
          return `form.controls.${o.name}.setValue(${o.value});`;
        }
        const keys = (['a', 'b'] as const).filter((k) => o[k] !== undefined);
        for (const k of keys) state[k] = o[k]!;
        const arg = `{ ${keys.map((k) => `${k}: ${o[k]}`).join(', ')} }`;
        const call = `${o.kind === 'patch' ? 'patchValue' : 'setValue'}(${arg})`;
        out.push(`${state.a} ${state.b}`);
        notes.push(
          keys.length === 2
            ? `\`${call}\` updates both controls and the group emits once: \`${state.a} ${state.b}\``
            : `\`${call}\` updates only \`${keys[0]}\`, and the group emits its whole value: \`${state.a} ${state.b}\``,
        );
        return `form.${call};`;
      });
      return {
        code: `import { FormControl, FormGroup } from '@angular/forms';

const form = new FormGroup({ a: new FormControl(${a0}), b: new FormControl(${b0}) });
form.valueChanges.subscribe((v) => console.log(v.a, v.b));
${lines.join('\n')}`,
        output: out.join('\n'),
        why: steps(notes),
      };
    },
  }).map(tagged('g')),

  // Disabled controls: left out of the group's value, still in getRawValue().
  ...generatedOutputs({
    family: 'ng-reactive-forms-value-changes',
    difficulty: 5,
    language: 'typescript',
    hints: [
      "A disabled control is left out of its group's `value`, but `getRawValue()` includes it.",
    ],
    count: 7,
    exclude: VALUE_CHANGES_EXCLUDE,
    params: (r) => {
      const names = ['a', 'b', 'c'] as const;
      const start = { a: r.int(1, 9), b: r.int(1, 9), c: r.int(1, 9) };
      const disabled = new Set<string>();
      const ops: { kind: 'disable' | 'enable' | 'set'; name: 'a' | 'b' | 'c'; value: number }[] =
        [];
      const length = r.int(3, 4);
      while (ops.length < length) {
        const name = r.pick(names);
        const roll = r.int(0, 2);
        if (roll === 0 && !disabled.has(name) && disabled.size < 2) {
          disabled.add(name);
          ops.push({ kind: 'disable', name, value: 0 });
        } else if (roll === 1 && disabled.has(name)) {
          disabled.delete(name);
          ops.push({ kind: 'enable', name, value: 0 });
        } else if (roll === 2) ops.push({ kind: 'set', name, value: r.int(10, 30) });
      }
      // A write to a disabled control, or one still disabled at the end: that is the lesson.
      const off = new Set<string>();
      let writeWhileOff = false;
      for (const o of ops) {
        if (o.kind === 'disable') off.add(o.name);
        else if (o.kind === 'enable') off.delete(o.name);
        else if (off.has(o.name)) writeWhileOff = true;
      }
      if (!ops.some((o) => o.kind === 'disable') || (!writeWhileOff && off.size === 0))
        return undefined;
      return { start, ops };
    },
    render: ({ start, ops }) => {
      const state: Record<string, number> = { ...start };
      const off = new Set<string>();
      const json = (all: boolean) =>
        JSON.stringify(
          Object.fromEntries(Object.entries(state).filter(([k]) => all || !off.has(k))),
        );
      const out: string[] = [];
      const notes: string[] = [];
      const lines = ops.map((o) => {
        if (o.kind === 'disable') off.add(o.name);
        else if (o.kind === 'enable') off.delete(o.name);
        else state[o.name] = o.value;
        out.push(json(false));
        const call = o.kind === 'set' ? `setValue(${o.value})` : `${o.kind}()`;
        notes.push(
          o.kind === 'set' && off.has(o.name)
            ? `\`${o.name}.${call}\` changes a disabled control: the group still emits, without \`${o.name}\``
            : `\`${o.name}.${call}\` emits \`${json(false)}\``,
        );
        return `form.controls.${o.name}.${call};`;
      });
      out.push(json(true));
      return {
        code: `import { FormControl, FormGroup } from '@angular/forms';

const form = new FormGroup({
  a: new FormControl(${start.a}),
  b: new FormControl(${start.b}),
  c: new FormControl(${start.c}),
});
form.valueChanges.subscribe((v) => console.log(JSON.stringify(v)));
${lines.join('\n')}
console.log(JSON.stringify(form.getRawValue()));`,
        output: out.join('\n'),
        why: `Every call emits the group's \`value\`, which leaves out disabled controls. ${steps(notes)} \`getRawValue()\` includes every control: \`${json(true)}\`.`,
      };
    },
  }).map(tagged('d')),

  // distinctUntilChanged compares with the last emitted value, not with the control's value.
  ...generatedOutputs({
    family: 'ng-reactive-forms-value-changes',
    difficulty: 5,
    language: 'typescript',
    hints: [
      '`valueChanges` emits on every `setValue`, even with the same value; `distinctUntilChanged` drops repeats of the last emitted value.',
    ],
    count: 7,
    exclude: VALUE_CHANGES_EXCLUDE,
    params: (r) => {
      const start = r.int(1, 9);
      const values = [start, r.int(1, 9), r.int(1, 9)];
      const ops = Array.from({ length: r.int(4, 5) }, () => ({
        value: r.pick(values),
        silent: r.chance(0.25),
      }));
      return { start, ops };
    },
    render: ({ start, ops }) => {
      let last: number | undefined;
      let value = start;
      let dropped = 0;
      let silentTrap = false;
      const out: string[] = [];
      const notes: string[] = [];
      const lines = ops.map((o) => {
        if (o.silent) {
          value = o.value;
          notes.push(`\`setValue(${o.value}, { emitEvent: false })\` emits nothing`);
          return `c.setValue(${o.value}, { emitEvent: false });`;
        }
        if (o.value === last) {
          dropped++;
          if (value !== last) silentTrap = true;
          notes.push(`\`setValue(${o.value})\` is dropped: ${o.value} was the last value emitted`);
        } else {
          notes.push(
            last === undefined && o.value === start
              ? `\`setValue(${o.value})\` passes: \`distinctUntilChanged\` never saw the starting ${start}`
              : `\`setValue(${o.value})\` passes`,
          );
          last = o.value;
          out.push(String(o.value));
        }
        value = o.value;
        return `c.setValue(${o.value});`;
      });
      const startTrap = ops.find((o) => !o.silent)?.value === start;
      return {
        code: `import { FormControl } from '@angular/forms';
import { distinctUntilChanged } from 'rxjs';

const c = new FormControl(${start});
c.valueChanges.pipe(distinctUntilChanged()).subscribe((v) => console.log(v));
${lines.join('\n')}`,
        interesting:
          dropped > 0 && out.length >= 2 && (silentTrap || startTrap || ops.some((o) => o.silent)),
        output: out.join('\n'),
        why: `\`distinctUntilChanged\` compares each value with the last one it let through. ${steps(notes)}`,
      };
    },
  }).map(tagged('u')),
];

// ---------------------------------------------------------------- validators

const VALIDATOR_EXCLUDE = ['PENDING\nINVALID true', 'INVALID\nchecking ada\nPENDING'];

const userValue = (r: Rng): string =>
  r.pick([...TAKEN, ...FREE, ...SHORT, ...SHORT.slice(0, 1), '']);

/** Sync validators: required and minLength(n). */
const syncErrors = (v: string, n: number): string | undefined =>
  v === '' ? 'required' : v.length < n ? 'minlength' : undefined;

const failWhy = (v: string, n: number): string =>
  v === ''
    ? 'fails `required`'
    : `has ${v.length} character${v.length === 1 ? '' : 's'}, fewer than \`minLength(${n})\``;

export const validatorsGenerated: readonly QuestionSource[] = [
  // Status after each write: the async validator runs only once the sync ones pass.
  ...generatedOutputs({
    family: 'ng-validators-async-pending',
    difficulty: 4,
    language: 'typescript',
    hints: [
      'Async validators run only when every sync validator passes, and the control is `PENDING` until they answer.',
    ],
    count: 7,
    exclude: VALIDATOR_EXCLUDE,
    params: (r) => {
      const taken = r.sample(TAKEN, 2);
      const values = [userValue(r), userValue(r), r.chance(0.6) ? r.pick(taken) : userValue(r)];
      const writes = values.slice(0, r.int(2, 3));
      const n = r.int(2, 3);
      const all = writes;
      // At least one value skips the async validator and one runs it.
      if (!all.some((v) => syncErrors(v, n)) || !all.some((v) => !syncErrors(v, n)))
        return undefined;
      return { taken, init: writes[0]!, writes: writes.slice(1), n };
    },
    render: ({ taken, init, writes, n }) => {
      const out: string[] = [];
      const notes: string[] = [];
      const run = (v: string, first: boolean) => {
        const who = first ? `the initial value \`'${v}'\`` : `\`setValue('${v}')\``;
        if (syncErrors(v, n)) {
          out.push('INVALID');
          notes.push(
            `${first ? who : `\`'${v}'\``} ${failWhy(v, n)}, so the async validator does not run (\`INVALID\`)`,
          );
        } else {
          out.push(`checking ${v}`, 'PENDING');
          notes.push(
            `${who} passes the sync validators, so \`unique\` runs and the control is \`PENDING\``,
          );
        }
      };
      run(init, true);
      for (const v of writes) run(v, false);
      const last = writes[writes.length - 1] ?? init;
      const isTaken = taken.includes(last);
      const final = syncErrors(last, n)
        ? 'INVALID false'
        : isTaken
          ? 'INVALID true'
          : 'VALID false';
      out.push(final);
      notes.push(
        syncErrors(last, n)
          ? `after 50 ms the control is still \`INVALID\` from the sync validators, without a \`taken\` error`
          : isTaken
            ? `after 50 ms \`unique\` has answered \`{ taken: true }\` for \`'${last}'\`: \`INVALID true\``
            : `after 50 ms \`unique\` has answered \`null\` for \`'${last}'\`: \`VALID false\``,
      );
      return {
        code: `${asyncImports(true)}
import { delay, of } from 'rxjs';

const taken = [${taken.map((t) => `'${t}'`).join(', ')}];
const unique = (c: AbstractControl) => {
  console.log('checking', c.value);
  return of(taken.includes(c.value) ? { taken: true } : null).pipe(delay(10));
};
const user = new FormControl('${init}', {
  validators: [Validators.required, Validators.minLength(${n})],
  asyncValidators: [unique],
});
console.log(user.status);
${writes.map((v) => `user.setValue('${v}');\nconsole.log(user.status);`).join('\n')}
setTimeout(() => console.log(user.status, user.hasError('taken')), 50);`,
        output: out.join('\n'),
        why: steps(notes),
      };
    },
  }).map(tagged('s')),

  // An async validator whose observable answers synchronously is never seen PENDING.
  ...generatedOutputs({
    family: 'ng-validators-async-pending',
    difficulty: 4,
    language: 'typescript',
    hints: [
      '`PENDING` lasts until the async validator emits. When should an observable like `of(...)` without `delay` emit?',
    ],
    count: 6,
    exclude: VALIDATOR_EXCLUDE,
    params: (r) => {
      const taken = r.sample(TAKEN, 2);
      const values = [r.pick([...FREE, ...taken]), r.pick(taken), r.pick(FREE)];
      const order = r.sample(values, 3).slice(0, r.int(2, 3));
      if (
        new Set(order).size < order.length ||
        !order.some((v) => taken.includes(v)) ||
        !order.some((v) => !taken.includes(v))
      )
        return undefined;
      return { taken, init: order[0]!, writes: order.slice(1) };
    },
    render: ({ taken, init, writes }) => {
      const line = (v: string) => (taken.includes(v) ? 'INVALID true' : 'VALID false');
      const out = [init, ...writes].map(line);
      const notes = [init, ...writes].map(
        (v) =>
          `\`'${v}'\` is ${taken.includes(v) ? 'taken: `INVALID true`' : 'free: `VALID false`'}`,
      );
      return {
        code: `${asyncImports(false)}
import { of } from 'rxjs';

const taken = [${taken.map((t) => `'${t}'`).join(', ')}];
const unique = (c: AbstractControl) => of(taken.includes(c.value) ? { taken: true } : null);
const user = new FormControl('${init}', { asyncValidators: [unique] });
console.log(user.status, user.hasError('taken'));
${writes.map((v) => `user.setValue('${v}');\nconsole.log(user.status, user.hasError('taken'));`).join('\n')}`,
        output: out.join('\n'),
        why: `The control is \`PENDING\` only until the async validator emits, and \`of(...)\` emits synchronously, while \`setValue\` (or the constructor) is still running. So every log already sees the result: ${notes.join(', ')}.`,
      };
    },
  }).map(tagged('o')),

  // statusChanges: one emission per write, and only the last async check answers.
  ...generatedOutputs({
    family: 'ng-validators-async-pending',
    difficulty: 5,
    language: 'typescript',
    hints: ['A new value cancels the async validation still running for the previous one.'],
    count: 7,
    exclude: VALIDATOR_EXCLUDE,
    params: (r) => {
      const taken = r.sample(TAKEN, 2);
      const writes = Array.from({ length: r.int(2, 3) }, () => userValue(r));
      if (r.chance(0.5)) writes[writes.length - 1] = r.pick(taken);
      const n = r.int(2, 3);
      const last = writes[writes.length - 1]!;
      const pending = writes.filter((v) => !syncErrors(v, n));
      // The last check answers, and an earlier one was cancelled.
      if (syncErrors(last, n) || pending.length < 2 || new Set(writes).size < writes.length)
        return undefined;
      return { taken, writes, n };
    },
    render: ({ taken, writes, n }) => {
      const out: string[] = [];
      const notes: string[] = [];
      for (const v of writes) {
        if (syncErrors(v, n)) {
          out.push('INVALID');
          notes.push(`\`'${v}'\` ${failWhy(v, n)}, so it emits \`INVALID\` without an async check`);
        } else {
          out.push('PENDING');
          notes.push(`\`setValue('${v}')\` starts an async check and emits \`PENDING\``);
        }
      }
      out.push('--');
      const last = writes[writes.length - 1]!;
      const result = taken.includes(last) ? 'INVALID' : 'VALID';
      out.push(result);
      return {
        code: `${asyncImports(true)}
import { delay, of } from 'rxjs';

const taken = [${taken.map((t) => `'${t}'`).join(', ')}];
const unique = (c: AbstractControl) =>
  of(taken.includes(c.value) ? { taken: true } : null).pipe(delay(10));
const user = new FormControl('', {
  validators: [Validators.required, Validators.minLength(${n})],
  asyncValidators: [unique],
});
user.statusChanges.subscribe((s) => console.log(s));
${writes.map((v) => `user.setValue('${v}');`).join('\n')}
console.log('--');`,
        output: out.join('\n'),
        why: `${steps(notes)} Each new value cancels the check still running for the previous one, so after the \`--\` line only the check for \`'${last}'\` answers: ${result === 'INVALID' ? `it is taken, so \`INVALID\`` : `it is free, so \`VALID\``}.`,
      };
    },
  }).map(tagged('e')),

  // The errors object: only the sync errors, and null while the async check runs.
  ...generatedOutputs({
    family: 'ng-validators-async-pending',
    difficulty: 4,
    language: 'typescript',
    hints: [
      '`minLength` and `maxLength` ignore an empty value: that is `required`’s job. A control waiting for its async validator has no errors yet.',
    ],
    count: 7,
    exclude: VALIDATOR_EXCLUDE,
    params: (r) => {
      const min = r.int(2, 4);
      const max = r.int(min + 2, 7);
      const pool = ['', 'a', 'ab', 'abc', 'ada', 'grace', 'barbara', 'kenneth', 'margaret', 'al'];
      const values = r.sample(pool, 3);
      const kinds = new Set(
        values.map((v) =>
          v === '' ? 'r' : v.length < min ? 'min' : v.length > max ? 'max' : 'ok',
        ),
      );
      if (kinds.size < 3 || !kinds.has('ok')) return undefined;
      return { min, max, values };
    },
    render: ({ min, max, values }) => {
      const out: string[] = [];
      const notes: string[] = [];
      for (const v of values) {
        if (v === '') {
          out.push('{"required":true} INVALID');
          notes.push("`''` fails only `required`: the length validators skip empty values");
        } else if (v.length < min || v.length > max) {
          const key = v.length < min ? 'minlength' : 'maxlength';
          const len = v.length < min ? min : max;
          out.push(`{"${key}":{"requiredLength":${len},"actualLength":${v.length}}} INVALID`);
          notes.push(
            `\`'${v}'\` has ${v.length} character${v.length === 1 ? '' : 's'}, so \`${key}\` reports both lengths`,
          );
        } else {
          out.push('null PENDING');
          notes.push(
            `\`'${v}'\` passes every sync validator: no errors yet, and \`PENDING\` while the async check runs`,
          );
        }
      }
      return {
        code: `import { FormControl, Validators } from '@angular/forms';
import { delay, of } from 'rxjs';

const unique = () => of(null).pipe(delay(10));
const user = new FormControl('', {
  validators: [Validators.required, Validators.minLength(${min}), Validators.maxLength(${max})],
  asyncValidators: [unique],
});
for (const value of [${values.map((v) => `'${v}'`).join(', ')}]) {
  user.setValue(value);
  console.log(JSON.stringify(user.errors), user.status);
}`,
        output: out.join('\n'),
        why: `${steps(notes)}`,
      };
    },
  }).map(tagged('x')),
];

// ---------------------------------------------------------------- form state events

const EVENTS_EXCLUDE = ['touched true\npristine false', 'VALID\nVALID\nINVALID'];

type MarkOp =
  'markAsTouched' | 'markAsUntouched' | 'markAsDirty' | 'markAsPristine' | 'setValue' | 'reset';
const MARKS: readonly MarkOp[] = [
  'markAsTouched',
  'markAsUntouched',
  'markAsDirty',
  'markAsPristine',
  'setValue',
  'reset',
];
const LETTERS = ['x', 'y', 'z', 'q'] as const;

export const formStateGenerated: readonly QuestionSource[] = [
  // Touched and pristine events: only when the state really changes.
  ...generatedOutputs({
    family: 'ng-form-state-events',
    difficulty: 5,
    language: 'typescript',
    hints: [
      'A touched or pristine event is emitted only when that state changes, and `setValue` changes neither.',
    ],
    count: 7,
    exclude: EVENTS_EXCLUDE,
    params: (r) => {
      const ops = Array.from({ length: r.int(4, 6) }, () => r.pick(MARKS));
      if (ops.some((op, i) => op === ops[i - 1])) return undefined;
      return { ops, letter: r.pick(LETTERS) };
    },
    render: ({ ops, letter }) => {
      let touched = false;
      let pristine = true;
      let silent = 0;
      const out: string[] = [];
      const notes: string[] = [];
      for (const op of ops) {
        const before = out.length;
        if (op === 'markAsTouched' || op === 'markAsUntouched') {
          const next = op === 'markAsTouched';
          if (touched !== next) out.push(`touched ${next}`);
          touched = next;
        } else if (op === 'markAsDirty' || op === 'markAsPristine') {
          const next = op === 'markAsPristine';
          if (pristine !== next) out.push(`pristine ${next}`);
          pristine = next;
        } else if (op === 'reset') {
          if (!pristine) out.push('pristine true');
          if (touched) out.push('touched false');
          pristine = true;
          touched = false;
        }
        const emitted = out.slice(before);
        if (emitted.length === 0) silent++;
        notes.push(
          emitted.length
            ? `\`${op}()\` emits ${emitted.map((e) => `\`${e}\``).join(' and ')}`
            : op === 'setValue'
              ? `\`setValue('${letter}')\` emits only value and status events`
              : op === 'reset'
                ? '`reset()` changes neither state: it is already pristine and untouched'
                : `\`${op}()\` changes nothing, so no event`,
        );
      }
      const lines = ops.map((op) =>
        op === 'setValue' ? `c.setValue('${letter}');` : `c.${op}();`,
      );
      return {
        code: `import { FormControl, PristineChangeEvent, TouchedChangeEvent } from '@angular/forms';

const c = new FormControl('');
c.events.subscribe((e) => {
  if (e instanceof TouchedChangeEvent) console.log('touched', e.touched);
  if (e instanceof PristineChangeEvent) console.log('pristine', e.pristine);
});
${lines.join('\n')}`,
        interesting: out.length >= 2 && silent >= 1 && silent <= 2,
        output: out.join('\n'),
        why: steps(notes),
      };
    },
  }).map(tagged('t')),

  // Status events: one per validation run, even when the status stays the same.
  ...generatedOutputs({
    family: 'ng-form-state-events',
    difficulty: 5,
    language: 'typescript',
    hints: [
      'Every validation run emits a status event, changed or not, unless the write passes `emitEvent: false`.',
    ],
    count: 7,
    exclude: EVENTS_EXCLUDE,
    params: (r) => {
      const n = r.int(2, 4);
      const pool = ['', 'a', 'ab', 'abc', 'node', 'hello', 'x'];
      const writes = Array.from({ length: r.int(3, 4) }, () => ({
        value: r.pick(pool),
        silent: r.chance(0.2),
      }));
      return { n, writes };
    },
    render: ({ n, writes }) => {
      const status = (v: string) => (v === '' || v.length < n ? 'INVALID' : 'VALID');
      const out: string[] = [];
      const notes: string[] = [];
      let repeat = false;
      for (const w of writes) {
        if (w.silent) {
          notes.push(`\`setValue('${w.value}', { emitEvent: false })\` validates silently`);
          continue;
        }
        const s = status(w.value);
        if (out[out.length - 1] === s) repeat = true;
        out.push(s);
        notes.push(
          `\`'${w.value}'\` is \`${s}\`${
            s === 'VALID' ? '' : w.value === '' ? ' (`required`)' : ` (shorter than ${n})`
          }`,
        );
      }
      return {
        code: `import { FormControl, StatusChangeEvent, Validators } from '@angular/forms';

const c = new FormControl('', [Validators.required, Validators.minLength(${n})]);
c.events.subscribe((e) => {
  if (e instanceof StatusChangeEvent) console.log(e.status);
});
${writes.map((w) => `c.setValue('${w.value}'${w.silent ? ', { emitEvent: false }' : ''});`).join('\n')}`,
        interesting: repeat && out.includes('VALID') && out.includes('INVALID'),
        output: out.join('\n'),
        why: `Each write runs the validators and emits a status event, even when the status did not change. ${steps(notes)}`,
      };
    },
  }).map(tagged('s')),

  // Every kind of event, and what reset() emits.
  ...generatedOutputs({
    family: 'ng-form-state-events',
    difficulty: 5,
    language: 'typescript',
    hints: [
      '`setValue` emits a value and a status event; `reset()` also marks the control pristine and untouched, and restores its default value.',
    ],
    count: 7,
    exclude: EVENTS_EXCLUDE,
    params: (r) => {
      const init = r.pick(['ada', 'grace', 'linus', 'ken']);
      const ops = Array.from({ length: r.int(3, 4) }, () =>
        r.pick(['setValue', 'markAsTouched', 'markAsDirty', 'reset'] as const),
      );
      if (ops[ops.length - 1] !== 'reset' && !ops.includes('reset')) return undefined;
      return { init, ops, value: r.pick(LETTERS), nonNullable: r.chance(0.5) };
    },
    render: ({ init, ops, value, nonNullable }) => {
      let touched = false;
      let pristine = true;
      const out: string[] = [];
      const notes: string[] = [];
      for (const op of ops) {
        const before = out.length;
        if (op === 'setValue') out.push(`value ${value}`, 'status VALID');
        else if (op === 'markAsTouched') {
          if (!touched) out.push('touched true');
          touched = true;
        } else if (op === 'markAsDirty') {
          if (pristine) out.push('pristine false');
          pristine = false;
        } else {
          if (!pristine) out.push('pristine true');
          if (touched) out.push('touched false');
          pristine = true;
          touched = false;
          out.push(`value ${nonNullable ? init : 'null'}`, 'status VALID');
        }
        const emitted = out.slice(before);
        const call = op === 'setValue' ? `setValue('${value}')` : `${op}()`;
        notes.push(
          emitted.length
            ? `\`${call}\` emits ${emitted.map((e) => `\`${e}\``).join(', ')}`
            : `\`${call}\` emits nothing: the state is already set`,
        );
      }
      return {
        code: `import {
  FormControl,
  PristineChangeEvent,
  StatusChangeEvent,
  TouchedChangeEvent,
  ValueChangeEvent,
} from '@angular/forms';

const c = new FormControl('${init}'${nonNullable ? ', { nonNullable: true }' : ''});
c.events.subscribe((e) => {
  if (e instanceof ValueChangeEvent) console.log('value', e.value);
  else if (e instanceof StatusChangeEvent) console.log('status', e.status);
  else if (e instanceof TouchedChangeEvent) console.log('touched', e.touched);
  else if (e instanceof PristineChangeEvent) console.log('pristine', e.pristine);
});
${ops.map((op) => (op === 'setValue' ? `c.setValue('${value}');` : `c.${op}();`)).join('\n')}`,
        output: out.join('\n'),
        why: `${steps(notes)} ${
          nonNullable
            ? `With \`nonNullable: true\`, \`reset()\` restores the initial \`'${init}'\`.`
            : '`reset()` without `nonNullable` sets the value to `null`, not the initial value.'
        }`,
      };
    },
  }).map(tagged('r')),

  // A group's own events: it changes state only when its children's state does.
  ...generatedOutputs({
    family: 'ng-form-state-events',
    difficulty: 5,
    language: 'typescript',
    hints: [
      'A group is touched once any child is touched, and dirty while any child is dirty; it emits only when that changes.',
    ],
    count: 7,
    exclude: EVENTS_EXCLUDE,
    params: (r) => {
      const ops = Array.from({ length: r.int(4, 5) }, () => ({
        name: r.pick(['name', 'email'] as const),
        op: r.pick(['markAsTouched', 'markAsDirty', 'markAsDirty', 'markAsPristine'] as const),
      }));
      return { ops };
    },
    render: ({ ops }) => {
      const touched = new Set<string>();
      const dirty = new Set<string>();
      let groupTouched = false;
      let groupPristine = true;
      let silent = 0;
      const out: string[] = [];
      const notes: string[] = [];
      for (const { name, op } of ops) {
        const before = out.length;
        if (op === 'markAsTouched') {
          touched.add(name);
          if (!groupTouched) out.push('touched true');
          groupTouched = true;
        } else if (op === 'markAsDirty') {
          dirty.add(name);
          if (groupPristine) out.push('pristine false');
          groupPristine = false;
        } else {
          dirty.delete(name);
          const next = dirty.size === 0;
          if (next !== groupPristine) out.push(`pristine ${next}`);
          groupPristine = next;
        }
        const emitted = out.slice(before);
        const call = `${name}.${op}()`;
        if (emitted.length) notes.push(`\`${call}\` makes the group emit \`${emitted[0]}\``);
        else {
          silent++;
          notes.push(
            op === 'markAsTouched'
              ? `\`${call}\`: the group is already touched`
              : op === 'markAsDirty'
                ? `\`${call}\`: the group is already dirty`
                : dirty.size
                  ? `\`${call}\`: the group stays dirty, because \`${[...dirty][0]}\` is still dirty`
                  : `\`${call}\`: the group was already pristine`,
          );
        }
      }
      return {
        code: `import { FormControl, FormGroup, PristineChangeEvent, TouchedChangeEvent } from '@angular/forms';

const form = new FormGroup({ name: new FormControl(''), email: new FormControl('') });
form.events.subscribe((e) => {
  if (e instanceof TouchedChangeEvent) console.log('touched', e.touched);
  if (e instanceof PristineChangeEvent) console.log('pristine', e.pristine);
});
${ops.map(({ name, op }) => `form.controls.${name}.${op}();`).join('\n')}`,
        interesting:
          out.length >= 2 &&
          silent >= 1 &&
          ops.some((o) => o.op === 'markAsPristine') &&
          new Set(ops.map((o) => o.name)).size === 2,
        output: out.join('\n'),
        why: `These are the group's own events. ${steps(notes)}`,
      };
    },
  }).map(tagged('g')),
];
