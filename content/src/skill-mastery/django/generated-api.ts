import type { QuestionSource } from '@pracstack/content-model';
import { generatedOutputs } from '../generated';
import { authApps, dbProgram, djangoProgram, drfApps } from './program';

/**
 * Generated versions of the Django forms, auth, DRF and testing output
 * questions (see ../generated.ts). Each `render` works out the answer by
 * following Django's (or DRF's) rules step by step: field cleaning, unique
 * checks, permission checks, session handling, serializer validation, view
 * dispatch and unittest outcomes. The build runs every program with the real
 * Django and DRF and fails if it prints anything else.
 */

// ---------------------------------------------------------------- helpers

/** Python's `repr` of a value built from strings, numbers, booleans, None, lists and dicts. */
const py = (v: unknown): string => {
  if (v === null || v === undefined) return 'None';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return `'${v}'`;
  if (Array.isArray(v)) return `[${v.map(py).join(', ')}]`;
  return `{${Object.entries(v as Record<string, unknown>)
    .map(([k, x]) => `'${k}': ${py(x)}`)
    .join(', ')}}`;
};
/** A Python string literal in the program (double quotes, like the hand-written code). */
const lit = (s: string): string => `"${s}"`;
const pyBool = (b: boolean): string => (b ? 'True' : 'False');
const tick = (s: string): string => `\`${s}\``;
const list = (items: readonly string[]): string =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const sentences = (items: readonly string[]): string => items.map((s) => `${cap(s)}.`).join(' ');
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A dict literal for form or serializer data; `undefined` values are left out. */
const dataLiteral = (entries: readonly (readonly [string, string | number | undefined])[]) =>
  `{${entries
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${lit(k)}: ${typeof v === 'number' ? v : lit(v!)}`)
    .join(', ')}}`;

const REQUIRED = 'This field is required.';

// ---------------------------------------------------------------- program setups

const auth = { apps: authApps, fastHasher: true } as const;
const SESSION_MIDDLEWARE = `MIDDLEWARE=[
        "django.contrib.sessions.middleware.SessionMiddleware",
        "django.contrib.auth.middleware.AuthenticationMiddleware",
    ]`;
const web = (extra: readonly string[] = []) => ({
  apps: [...authApps, 'django.contrib.sessions'],
  fastHasher: true,
  urls: true,
  settings: ['SECRET_KEY="practice-only-not-secret"', SESSION_MIDDLEWARE, ...extra],
});
const MIGRATE = `from django.core.management import call_command

call_command("migrate", verbosity=0)  # creates the auth tables`;

const drf = { apps: drfApps } as const;
const api = { apps: drfApps, urls: true } as const;

/** Runs a TestCase class and prints "tests failures errors" (as in testing.ts). */
const RUN = `import io
import unittest

def run(case):
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(case)
    result = unittest.TextTestRunner(stream=io.StringIO()).run(suite)
    print(result.testsRun, len(result.failures), len(result.errors))`;

// ================================================================ forms

type Raw = string | undefined;

const SIGNUP_NAMES: readonly Raw[] = [
  'Ada',
  '  Grace  ',
  '   ',
  undefined,
  'Bartholomew',
  'Margaret',
];
const SIGNUP_AGES: readonly Raw[] = ['36', '7', 'ten', undefined, '15', '21'];
const NICKNAMES: readonly Raw[] = ['ace', '  ', undefined, ' kit '];

const CHECKBOX: readonly Raw[] = ['on', 'yes', '', 'false', 'False', '0', 'off', undefined];
/** Django's CheckboxInput: missing is False, "true"/"false" in any case map, else bool(value). */
const checkbox = (v: Raw): boolean => {
  if (v === undefined) return false;
  const lower = v.toLowerCase();
  if (lower === 'true') return true;
  if (lower === 'false') return false;
  return v !== '';
};
const checkboxReason = (v: Raw): string =>
  v === undefined
    ? 'a missing checkbox is `False`'
    : v === ''
      ? 'the empty string is `False`'
      : v.toLowerCase() === 'false'
        ? `${lit(v)} is translated to \`False\` (any case)`
        : `${lit(v)} is a non-empty string, so it is \`True\``;

const USERNAMES = ['Ada', 'ADMIN', ' root ', 'Root', 'grace', 'admin', '  Linus ', 'ROOT'] as const;

const EMAIL_SUBMISSIONS = [
  'ada@example.com',
  'ADA@example.com',
  ' grace@example.com ',
  'grace@example.com',
  'linus@',
  '',
  'ken@example.com',
] as const;

export const formsGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'dj-form-is-valid',
    difficulty: 1,
    language: 'python',
    hints: [
      '`is_valid()` runs every field’s validation; `cleaned_data` holds converted values.',
      'Form data arrives as strings.',
    ],
    count: 7,
    exclude: ["True\n{'name': 'Ada', 'age': 36}", "False\n['name']\n{'nickname': 'ace'}"],
    params: (r) => ({
      name: r.pick(SIGNUP_NAMES),
      age: r.pick(SIGNUP_AGES),
      nick: r.pick(NICKNAMES),
      maxLength: r.pick([6, 8, 10]),
      min: r.pick([13, 16, 18]),
    }),
    render: ({ name, age, nick, maxLength, min }) => {
      const errors: string[] = [];
      const cleaned: Record<string, unknown> = {};
      const why: string[] = [];
      const stripped = name?.trim();
      if (stripped === undefined || stripped === '') {
        errors.push('name');
        why.push(
          name === undefined
            ? '`name` is missing, and fields are required by default'
            : `\`CharField\` strips ${lit(name)} to the empty string, so the required \`name\` fails`,
        );
      } else if (stripped.length > maxLength) {
        errors.push('name');
        why.push(
          `${lit(stripped)} has ${stripped.length} characters, more than \`max_length=${maxLength}\``,
        );
      } else {
        cleaned['name'] = stripped;
        if (stripped !== name) why.push(`\`CharField\` strips ${lit(name!)} to ${lit(stripped)}`);
      }
      if (age === undefined) {
        errors.push('age');
        why.push('`age` is missing and required');
      } else if (!/^\d+$/.test(age)) {
        errors.push('age');
        why.push(`${lit(age)} is not a whole number, so \`age\` fails`);
      } else if (Number(age) < min) {
        errors.push('age');
        why.push(`${lit(age)} converts to ${age}, which is below \`min_value=${min}\``);
      } else {
        cleaned['age'] = Number(age);
        why.push(`\`IntegerField\` converts ${lit(age)} to the integer ${age}`);
      }
      const nickname = (nick ?? '').trim();
      cleaned['nickname'] = nickname;
      why.push(
        nickname === ''
          ? `the optional \`nickname\` ${nick === undefined ? 'is missing' : 'is only spaces'}, so it becomes \`''\``
          : `the optional \`nickname\` is cleaned to ${lit(nickname)}`,
      );
      const valid = errors.length === 0;
      return {
        code: djangoProgram(`from django import forms

class SignupForm(forms.Form):
    name = forms.CharField(max_length=${maxLength})
    age = forms.IntegerField(min_value=${min})
    nickname = forms.CharField(required=False)

form = SignupForm(${dataLiteral([
          ['name', name],
          ['age', age],
          ['nickname', nick],
        ])})
print(form.is_valid(), sorted(form.errors))
print(form.cleaned_data)`),
        output: `${pyBool(valid)} ${py(errors.sort())}\n${py(cleaned)}`,
        why: `${sentences(why)} ${
          valid
            ? 'Every field passed, so the form is valid.'
            : '`cleaned_data` keeps only the fields that passed, in declaration order.'
        }`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-form-field-cleaning',
    difficulty: 2,
    language: 'python',
    hints: [
      'An HTML checkbox sends nothing when unchecked; the checkbox widget turns the raw value into a boolean.',
      'A required `BooleanField` must be `True`.',
    ],
    count: 7,
    exclude: [
      "False ['accept']\nTrue {'name': 'Ada', 'accept': True, 'newsletter': False}",
      "False ['body'] ''",
    ],
    params: (r) => ({
      name: r.pick(['  Ada  ', 'Grace', '   ', undefined] as const),
      nameRequired: r.chance(0.5),
      accept: r.pick(CHECKBOX),
      newsletter: r.pick(CHECKBOX),
    }),
    render: ({ name, nameRequired, accept, newsletter }) => {
      const errors: string[] = [];
      const cleaned: Record<string, unknown> = {};
      const why: string[] = [];
      const n = (name ?? '').trim();
      if (n === '' && nameRequired) {
        errors.push('name');
        why.push(
          name === undefined
            ? 'the required `name` is missing'
            : 'the required `name` is stripped to nothing, so it fails',
        );
      } else {
        cleaned['name'] = n;
        if (n === '')
          why.push(
            `the optional \`name\` ${name === undefined ? 'is missing' : 'strips to nothing'}, giving \`''\``,
          );
        else if (n !== name) why.push(`\`name\` is stripped to ${lit(n)}`);
      }
      const a = checkbox(accept);
      if (a) cleaned['accept'] = true;
      else errors.push('accept');
      why.push(
        `for \`accept\`, ${checkboxReason(accept)}${a ? '' : ', and a required `BooleanField` must be checked'}`,
      );
      const nl = checkbox(newsletter);
      cleaned['newsletter'] = nl;
      why.push(`for the optional \`newsletter\`, ${checkboxReason(newsletter)}`);
      const valid = errors.length === 0;
      return {
        interesting: [accept, newsletter].some((v) => v !== undefined && v !== 'on'),
        code: djangoProgram(`from django import forms

class TermsForm(forms.Form):
    name = forms.CharField(${nameRequired ? '' : 'required=False'})
    accept = forms.BooleanField()
    newsletter = forms.BooleanField(required=False)

form = TermsForm(${dataLiteral([
          ['name', name],
          ['accept', accept],
          ['newsletter', newsletter],
        ])})
print(form.is_valid(), sorted(form.errors))
print(form.cleaned_data)`),
        output: `${pyBool(valid)} ${py(errors.sort())}\n${py(cleaned)}`,
        why: `${sentences(why)} The checkbox widget maps "true" and "false" (any case), treats a missing value as \`False\`, and turns any other string into \`bool(value)\`, so even "0" and "off" count as checked.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-form-clean-field',
    difficulty: 2,
    language: 'python',
    hints: [
      '`clean_<field>()` runs after the field’s own cleaning; whatever it returns is stored.',
      'Raising `ValidationError` there attaches the error to that field.',
    ],
    count: 7,
    exclude: ["True {'username': None}", 'True ada\nFalse Reserved name.'],
    params: (r) => ({
      inputs: r.sample(USERNAMES, 3),
      mode: r.pick(['lower-first', 'check-first', 'no-return'] as const),
      reserved: r.sample(['admin', 'root', 'staff'], 2),
    }),
    render: ({ inputs, mode, reserved }) => {
      const results = inputs.map((raw) => {
        const stripped = raw.trim();
        const lowered = stripped.toLowerCase();
        const checked = mode === 'check-first' ? stripped : lowered;
        if (reserved.includes(checked)) return { raw, stripped, valid: false, value: null };
        const value = mode === 'no-return' ? null : lowered;
        return { raw, stripped, valid: true, value };
      });
      const body =
        mode === 'check-first'
          ? `        value = self.cleaned_data["username"]
        if value in (${reserved.map(lit).join(', ')}):
            raise forms.ValidationError("Reserved name.")
        return value.lower()`
          : `        value = self.cleaned_data["username"].lower()
        if value in (${reserved.map(lit).join(', ')}):
            raise forms.ValidationError("Reserved name.")${mode === 'no-return' ? '' : '\n        return value'}`;
      const steps = results.map((x) => {
        const strip = x.stripped !== x.raw ? ` (stripped to ${lit(x.stripped)})` : '';
        if (!x.valid)
          return `${lit(x.raw)}${strip} is reserved, so the form is invalid and \`username\` is not in \`cleaned_data\`: \`.get()\` gives \`None\``;
        if (mode === 'no-return')
          return `${lit(x.raw)}${strip} passes, but the method returns \`None\`, which replaces the value`;
        return `${lit(x.raw)}${strip} passes and is stored as ${lit(x.value!)}`;
      });
      const note =
        mode === 'check-first'
          ? ' The reserved check runs before lowercasing, so it is case-sensitive.'
          : mode === 'no-return'
            ? ' The method never returns the value: always end with `return value`.'
            : ' The check compares the lowercased value, so it ignores case.';
      return {
        interesting:
          mode === 'check-first'
            ? results.some((x) => x.valid && reserved.includes(x.stripped.toLowerCase()))
            : results.some((x) => !x.valid) || mode === 'no-return',
        code: djangoProgram(`from django import forms

class UsernameForm(forms.Form):
    username = forms.CharField()

    def clean_username(self):
${body}

for raw in [${inputs.map(lit).join(', ')}]:
    form = UsernameForm({"username": raw})
    print(form.is_valid(), form.cleaned_data.get("username"))`),
        output: results.map((x) => `${pyBool(x.valid)} ${x.value ?? 'None'}`).join('\n'),
        why: `\`CharField\` strips the input first, then \`clean_username()\` runs. ${sentences(steps)}${note}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-form-clean',
    difficulty: 3,
    language: 'python',
    hints: [
      '`clean()` runs after every field was cleaned; fields that failed are missing from `cleaned_data`.',
      'An error raised in `clean()` goes to `__all__`; `add_error(field, ...)` attaches it to a field.',
    ],
    count: 7,
    exclude: [
      "False\nPasswords do not match.\n['__all__']",
      "False {'end': ['End must be after start.']}\nFalse ['start']",
    ],
    params: (r) => {
      const values = ['1', '3', '5', '8', 'x'];
      const pairs = Array.from({ length: r.int(2, 3) }, () => [r.pick(values), r.pick(values)]);
      return {
        pairs: pairs as [string, string][],
        addError: r.chance(0.5),
        strict: r.chance(0.5),
      };
    },
    render: ({ pairs, addError, strict }) => {
      const op = strict ? '<=' : '<';
      const lines: string[] = [];
      const why: string[] = [];
      for (const [start, end] of pairs) {
        const s = /^\d+$/.test(start) ? Number(start) : undefined;
        const e = /^\d+$/.test(end) ? Number(end) : undefined;
        const errors: string[] = [];
        const cleaned: string[] = [];
        if (s === undefined) errors.push('start');
        else cleaned.push('start');
        if (e === undefined) errors.push('end');
        else cleaned.push('end');
        const bad = s !== undefined && e !== undefined && (strict ? e <= s : e < s);
        let reason: string;
        if (s === undefined || e === undefined) {
          reason = `(${lit(start)}, ${lit(end)}): ${list(errors.map(tick))} ${errors.length === 1 ? 'is not a whole number, so it is' : 'are not whole numbers, so they are'} missing from \`cleaned_data\` and the comparison is skipped`;
        } else if (bad) {
          if (addError) {
            errors.push('end');
            cleaned.splice(cleaned.indexOf('end'), 1);
            reason = `(${start}, ${end}): ${e} ${op} ${s}, so \`add_error("end", ...)\` adds the error to \`end\` and removes it from \`cleaned_data\``;
          } else {
            errors.push('__all__');
            reason = `(${start}, ${end}): ${e} ${op} ${s}, so the raised error is stored under \`__all__\`; both fields stay in \`cleaned_data\``;
          }
        } else {
          reason = `(${start}, ${end}): ${e} ${op} ${s} is false, so the form is valid`;
        }
        lines.push(`${pyBool(errors.length === 0)} ${py(errors.sort())} ${py(cleaned.sort())}`);
        why.push(reason);
      }
      return {
        interesting:
          pairs.some(([s, e]) => /^\d+$/.test(s) && /^\d+$/.test(e) && Number(e) <= Number(s)) &&
          new Set(lines).size === lines.length,
        code: djangoProgram(`from django import forms

class BookingForm(forms.Form):
    start = forms.IntegerField()
    end = forms.IntegerField()

    def clean(self):
        data = super().clean()
        start, end = data.get("start"), data.get("end")
        if start is not None and end is not None and end ${op} start:
            ${addError ? 'self.add_error("end", "End must be after start.")' : 'raise forms.ValidationError("End must be after start.")'}
        return data

for start, end in [${pairs.map(([s, e]) => `(${lit(s)}, ${lit(e)})`).join(', ')}]:
    form = BookingForm({"start": start, "end": end})
    print(form.is_valid(), sorted(form.errors), sorted(form.cleaned_data))`),
        output: lines.join('\n'),
        why: sentences(why),
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-form-modelform',
    difficulty: 3,
    language: 'python',
    hints: [
      'A ModelForm validates the model too: `unique=True` becomes a query that looks for an existing row.',
      'The lookup is an exact comparison, after the field’s own cleaning.',
    ],
    count: 7,
    exclude: ['False Account with this Email already exists.\nTrue', "None 0\n('Buy milk', 'ada')"],
    params: (r) => ({
      existing: r.sample(['ada@example.com', 'grace@example.com'], r.int(1, 2)),
      submitted: r.sample(EMAIL_SUBMISSIONS, 4),
    }),
    render: ({ existing, submitted }) => {
      const stored = [...existing];
      const lines: string[] = [];
      const why: string[] = [];
      for (const raw of submitted) {
        const email = raw.trim();
        if (email === '') {
          lines.push(`error ${REQUIRED}`);
          why.push(`${lit(raw)} is empty, so the required field fails`);
        } else if (!/^[^@\s]+@[^@\s]+\.[a-z]+$/.test(email)) {
          lines.push('error Enter a valid email address.');
          why.push(`${lit(raw)} is not a valid address`);
        } else if (stored.includes(email)) {
          lines.push('error Account with this Email already exists.');
          why.push(
            `${lit(raw)}${email !== raw ? ` is stripped to ${lit(email)}, which` : ''} already exists`,
          );
        } else {
          stored.push(email);
          lines.push(`saved ${stored.length}`);
          why.push(
            `${lit(raw)}${email !== raw ? ` is stripped to ${lit(email)} and` : ' is'} new${
              stored.some((x) => x.toLowerCase() === email.toLowerCase() && x !== email)
                ? ' (the unique check is case-sensitive here)'
                : ''
            }, so it is saved with id ${stored.length}`,
          );
        }
      }
      lines.push(String(stored.length));
      return {
        interesting: lines.some((l) => l.startsWith('error Account')),
        code: dbProgram(`from django import forms
from django.db import connection, models

class Account(models.Model):
    email = models.EmailField(unique=True)
    bio = models.TextField(blank=True)

    class Meta:
        app_label = "users"

class AccountForm(forms.ModelForm):
    class Meta:
        model = Account
        fields = ["email", "bio"]

with connection.schema_editor() as editor:
    editor.create_model(Account)

${existing.map((e) => `Account.objects.create(email=${lit(e)})`).join('\n')}
for email in [${submitted.map(lit).join(', ')}]:
    form = AccountForm({"email": email})
    if form.is_valid():
        form.save()
        print("saved", form.instance.pk)
    else:
        print("error", form.errors["email"][0])
print(Account.objects.count())`),
        output: lines.join('\n'),
        why: `${sentences(why)} The unique check is part of \`is_valid()\`, so duplicates become form errors instead of an \`IntegrityError\`; \`bio\` has \`blank=True\` and is not required.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-form-modelform-instance',
    difficulty: 4,
    language: 'python',
    hints: [
      'Validation copies the cleaned values onto the instance before the unique check runs.',
      'Only `form.save()` writes to the database.',
    ],
    count: 6,
    exclude: ['True\nAda L. Ada', "False ['email']\nada@example.com Grace H. grace@example.com"],
    params: (r) => ({
      target: r.pick(['own', 'other', 'new'] as const),
      save: r.chance(0.5),
      name: r.pick(['Grace H.', 'G. Hopper', 'Amazing Grace', 'Rear Admiral']),
    }),
    render: ({ target, save, name }) => {
      const email =
        target === 'own'
          ? 'grace@example.com'
          : target === 'other'
            ? 'ada@example.com'
            : 'hopper@example.com';
      const valid = target !== 'other';
      const saved = valid && save;
      const dbName = saved ? name : 'Grace';
      const run = save
        ? `if form.is_valid():
    form.save()
print(form.is_valid(), list(form.errors))`
        : 'print(form.is_valid(), list(form.errors))';
      return {
        code: dbProgram(`from django import forms
from django.db import connection, models

class Account(models.Model):
    email = models.EmailField(unique=True)
    name = models.CharField(max_length=30)

    class Meta:
        app_label = "users"

class AccountForm(forms.ModelForm):
    class Meta:
        model = Account
        fields = ["email", "name"]

with connection.schema_editor() as editor:
    editor.create_model(Account)

Account.objects.create(email="ada@example.com", name="Ada")
grace = Account.objects.create(email="grace@example.com", name="Grace")
form = AccountForm({"email": ${lit(email)}, "name": ${lit(name)}}, instance=grace)
${run}
print(grace.email, grace.name, Account.objects.get(pk=grace.pk).name)`),
        output: `${pyBool(valid)} ${valid ? '[]' : "['email']"}\n${email} ${name} ${dbName}`,
        why: `${
          target === 'own'
            ? 'Keeping her own email is fine: the unique check excludes the instance being edited.'
            : target === 'other'
              ? 'Ada already uses that email, so the unique check fails on `email`.'
              : 'The new email is unused, so the form is valid.'
        } Validation copied the cleaned values onto \`grace\` in memory before the unique check ran, so \`grace\` shows ${lit(email)} and ${lit(name)}. ${
          saved
            ? '`form.save()` then wrote the new name to the database.'
            : save
              ? 'The invalid form is never saved, so the database row still says "Grace".'
              : 'Nothing called `form.save()`, so the database row still says "Grace".'
        }`,
      };
    },
  }),
];

// ================================================================ auth

const PASSWORDS = ['correct horse', 's3cret', 'open sesame', 'hunter2', 'Tr0ub4dor'] as const;
const swapFirst = (s: string): string => {
  const c = s.charAt(0);
  return (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()) + s.slice(1);
};

const PERMS = ['add', 'change', 'delete', 'view'].flatMap((a) =>
  ['user', 'group'].map((m) => `${a}_${m}`),
);

const LOGIN_DEVICES = ['laptop', 'phone', 'tablet'] as const;

export const authGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'dj-auth-passwords',
    difficulty: 1,
    language: 'python',
    hints: [
      '`check_password()` hashes the candidate and compares; passwords are compared exactly.',
      '`set_password()` changes only the object in memory until `save()`.',
    ],
    count: 7,
    exclude: ['False\nmd5\nTrue False', 'False False'],
    params: (r) => {
      const pw = r.pick(PASSWORDS);
      const pw2 = r.pick(PASSWORDS.filter((p) => p !== pw));
      const variants = [pw, swapFirst(pw), `${pw} `, ` ${pw}`, pw.toUpperCase(), pw2];
      const candidates = r.sample([...new Set(variants)], 3);
      if (!candidates.includes(pw) && r.chance(0.6)) candidates[r.int(0, 2)] = pw;
      return { pw, pw2, candidates, change: r.chance(0.5), save: r.chance(0.5) };
    },
    render: ({ pw, pw2, candidates, change, save }) => {
      const results = candidates.map((c) => c === pw);
      const why = candidates.map((c, i) =>
        results[i]
          ? `${lit(c)} is the exact password`
          : c.trim() === pw
            ? `${lit(c)} has extra whitespace, and nothing is stripped`
            : c.toLowerCase() === pw.toLowerCase()
              ? `${lit(c)} differs in case, and passwords are case-sensitive`
              : `${lit(c)} is a different password`,
      );
      const lines = [results.map(pyBool).join(' ')];
      let tail = '';
      if (change) {
        lines.push(`False True ${pyBool(save)}`);
        tail = ` Then \`set_password(${lit(pw2)})\` replaces the hash on \`user\`, so the old password fails and the new one works; ${
          save
            ? '`save()` stored it, so the freshly loaded user accepts it too.'
            : 'but without `save()` the database still has the old hash, so the freshly loaded user rejects the new password.'
        }`;
      }
      return {
        interesting: results.includes(false),
        code: dbProgram(
          `${MIGRATE}
from django.contrib.auth.models import User

user = User.objects.create_user("ada", password=${lit(pw)})
print(${candidates.map((c) => `user.check_password(${lit(c)})`).join(', ')})${
            change
              ? `
user.set_password(${lit(pw2)})${save ? '\nuser.save()' : ''}
print(user.check_password(${lit(pw)}), user.check_password(${lit(pw2)}), User.objects.get().check_password(${lit(pw2)}))`
              : ''
          }`,
          auth,
        ),
        output: lines.join('\n'),
        why: `${sentences(why)}${tail}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-auth-permissions',
    difficulty: 3,
    language: 'python',
    hints: [
      'Permission strings are `"<app_label>.<codename>"`, for example `"auth.add_user"`.',
      'Users get permissions directly or through groups; active superusers have all of them, inactive users none.',
    ],
    count: 7,
    exclude: ['True False\nFalse', 'True True\nFalse'],
    params: (r) => {
      const [g1, g2, d1, other] = r.sample(PERMS, 4) as [string, string, string, string];
      const kind = r.pick(['normal', 'normal', 'superuser', 'inactive'] as const);
      const checks = r.sample([`auth.${g1}`, `auth.${d1}`, `auth.${other}`, g2, `auth.${g2}`], 3);
      return { group: [g1, g2], direct: d1, kind, checks };
    },
    render: ({ group, direct, kind, checks }) => {
      const has = (p: string): boolean => {
        if (kind === 'inactive') return false;
        if (kind === 'superuser') return true;
        if (!p.startsWith('auth.')) return false;
        const code = p.slice(5);
        return group.includes(code) || code === direct;
      };
      const results = checks.map(has);
      const reason = (p: string): string => {
        if (kind === 'inactive') return '';
        if (kind === 'superuser') return '';
        if (!p.startsWith('auth.')) return `${lit(p)} has no app label, so it matches nothing`;
        const code = p.slice(5);
        if (group.includes(code)) return `${lit(p)} comes from the group`;
        if (code === direct) return `${lit(p)} was granted directly`;
        return `${lit(p)} was never granted`;
      };
      const why =
        kind === 'superuser'
          ? 'Ada is an active superuser, so every check passes, even one without an app label.'
          : kind === 'inactive'
            ? 'Ada is inactive, so `has_perm()` is `False` for everything, whatever her groups and direct permissions grant.'
            : sentences(checks.map(reason));
      return {
        code: dbProgram(
          `${MIGRATE}
from django.contrib.auth.models import Group, Permission, User

editors = Group.objects.create(name="editors")
editors.permissions.add(${group.map((c) => `Permission.objects.get(codename=${lit(c)})`).join(', ')})
ada = User.objects.create_user("ada"${kind === 'superuser' ? ', is_superuser=True' : ''})
ada.groups.add(editors)
ada.user_permissions.add(Permission.objects.get(codename=${lit(direct)}))${kind === 'inactive' ? '\nada.is_active = False' : ''}
print(${checks.map((p) => `ada.has_perm(${lit(p)})`).join(', ')})`,
          auth,
        ),
        output: results.map(pyBool).join(' '),
        why,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-auth-login-required',
    difficulty: 2,
    language: 'python',
    hints: [
      '`login_required` redirects anonymous users to `settings.LOGIN_URL` with a `next` parameter.',
      '`permission_required` redirects too, unless `raise_exception=True` makes it answer 403.',
    ],
    count: 7,
    exclude: ['302 /accounts/login/?next=/dashboard/\nHi ada', '403\n403\n200'],
    params: (r) => ({
      view: r.pick(['reports', 'billing', 'settings', 'inbox']),
      decorator: r.pick(['login', 'perm', 'perm-raise'] as const),
      loginUrl: r.pick(['/accounts/login/', '/accounts/login/', '/signin/']),
      query: r.pick(['', '', '?page=2', '?tab=all']),
    }),
    render: ({ view, decorator, loginUrl, query }) => {
      const path = `/${view}/${query}`;
      const next = `/${view}/${query.replace('?', '%3F').replace('=', '%3D')}`;
      const redirect = `302 ${loginUrl}?next=${next}`;
      const anon = decorator === 'perm-raise' ? '403 -' : redirect;
      const member = decorator === 'login' ? '200 -' : decorator === 'perm' ? redirect : '403 -';
      const deco =
        decorator === 'login'
          ? '@login_required'
          : `@permission_required("auth.view_user"${decorator === 'perm-raise' ? ', raise_exception=True' : ''})`;
      const custom = loginUrl !== '/accounts/login/';
      return {
        code: dbProgram(
          `${MIGRATE}
from django.contrib.auth.decorators import ${decorator === 'login' ? 'login_required' : 'permission_required'}
from django.contrib.auth.models import User
from django.http import HttpResponse
from django.test import Client
from django.urls import path

${deco}
def ${view}(request):
    return HttpResponse("ok")

urlpatterns = [path("${view}/", ${view})]

anon, member, admin = Client(), Client(), Client()
member.force_login(User.objects.create_user("ada"))
admin.force_login(User.objects.create_superuser("root"))
for client in (anon, member, admin):
    r = client.get(${lit(path)})
    print(r.status_code, r.get("Location", "-"))`,
          web(custom ? [`LOGIN_URL=${lit(loginUrl)}`] : []),
        ),
        output: [anon, member, '200 -'].join('\n'),
        why: `${
          decorator === 'login'
            ? `The anonymous client is redirected to ${custom ? `the custom \`LOGIN_URL\` ${tick(loginUrl)}` : `the default \`LOGIN_URL\` ${tick(loginUrl)}`}; any logged-in user may see the page.`
            : decorator === 'perm'
              ? `Without \`raise_exception\`, \`permission_required\` redirects everyone lacking \`auth.view_user\` to ${tick(loginUrl)}, even the logged-in Ada, which is confusing for her; only the superuser gets in.`
              : 'With `raise_exception=True`, a missing permission answers 403 Forbidden, for the anonymous client and Ada alike; only the superuser has every permission.'
        } ${
          decorator !== 'perm-raise'
            ? query
              ? `The \`next\` parameter holds the full path, with \`?\` and \`=\` URL-encoded as \`%3F\` and \`%3D\`.`
              : 'The `next` parameter holds the requested path, so the login view can send the user back.'
            : ''
        }`.trim(),
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-auth-sessions',
    difficulty: 2,
    language: 'python',
    hints: [
      'Each test client keeps its own `sessionid` cookie, so each has its own session.',
      '`logout()` flushes the session: the data is deleted and the cookie cleared.',
    ],
    count: 7,
    exclude: ['3 1', '1 2'],
    params: (r) => {
      const ops = Array.from({ length: r.int(4, 6) }, () =>
        r.pick([
          'alice.get',
          'alice.get',
          'bob.get',
          'bob.get',
          'alice.logout',
          'bob.logout',
        ] as const),
      );
      if (!ops.some((o) => o.endsWith('logout'))) return undefined;
      if (ops[ops.length - 1]!.endsWith('logout') && r.chance(0.5)) return undefined;
      return { ops, step: r.pick([1, 1, 2, 5, 10]) };
    },
    render: ({ ops, step }) => {
      const counts: Record<string, number> = { alice: 0, bob: 0 };
      const trace: Record<string, string[]> = { alice: [], bob: [] };
      let emptyLogout = false;
      for (const op of ops) {
        const [who, action] = op.split('.') as [string, string];
        if (action === 'get') {
          counts[who] = counts[who]! + step;
          trace[who]!.push(String(counts[who]));
        } else {
          if (counts[who] === 0) emptyLogout = true;
          trace[who]!.push('logout');
          counts[who] = 0;
        }
      }
      const a = counts['alice']! + step;
      const b = counts['bob']! + step;
      trace['alice']!.push(String(a));
      trace['bob']!.push(String(b));
      const show = (who: string) =>
        `${cap(who)}: ${trace[who]!.map((t) => (t === 'logout' ? 'logout (flushed)' : t)).join(', ')}`;
      return {
        interesting: !emptyLogout,
        code: dbProgram(
          `from django.core.management import call_command

call_command("migrate", verbosity=0)  # creates the session table
from django.http import HttpResponse
from django.test import Client
from django.urls import path

def visits(request):
    request.session["n"] = request.session.get("n", 0) + ${step}
    return HttpResponse(request.session["n"])

urlpatterns = [path("visits/", visits)]

alice, bob = Client(), Client()
${ops.map((o) => `${o}(${o.endsWith('get') ? '"/visits/"' : ''})`).join('\n')}
print(alice.get("/visits/").content.decode(), bob.get("/visits/").content.decode())`,
          web(),
        ),
        output: `${a} ${b}`,
        why: `Each client has its own \`sessionid\` cookie, so its own session, and every request adds ${step}. \`logout()\` flushes the session, so the next request starts again from 0. ${show('alice')}. ${show('bob')}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-auth-custom-backend',
    difficulty: 4,
    language: 'python',
    hints: [
      '`authenticate()` tries each backend in `AUTHENTICATION_BACKENDS` order until one returns a user.',
      'Returning `None` means “not mine, ask the next backend”.',
    ],
    count: 7,
    exclude: ['ada EmailBackend\nada ModelBackend', 'None ada'],
    params: (r) => {
      const attempts = r.sample(
        [
          ['ADA@example.com', 's3cret'],
          ['ada@example.com', 'S3cret'],
          ['ada', 's3cret'],
          ['Ada', 's3cret'],
          ['grace@EXAMPLE.com', 'hopper'],
          ['grace', 'hopper'],
          ['grace', 's3cret'],
          ['linus@example.com', 's3cret'],
        ] as const,
        3,
      );
      return { attempts, graceInactive: r.chance(0.35) };
    },
    render: ({ attempts, graceInactive }) => {
      const users = [
        { name: 'ada', email: 'ada@example.com', pw: 's3cret', active: true },
        { name: 'grace', email: 'grace@example.com', pw: 'hopper', active: !graceInactive },
      ];
      const lines: string[] = [];
      const why: string[] = [];
      for (const [login, pw] of attempts) {
        const byEmail = users.find((u) => u.email.toLowerCase() === login.toLowerCase());
        const byName = users.find((u) => u.name === login);
        if (byEmail && byEmail.pw === pw && byEmail.active) {
          lines.push(`${byEmail.name} EmailBackend`);
          why.push(
            `${lit(login)} matches ${byEmail.name}’s email (ignoring case) and the password is right`,
          );
        } else if (byName && byName.pw === pw && byName.active) {
          lines.push(`${byName.name} ModelBackend`);
          why.push(
            `${lit(login)} is no email, so \`EmailBackend\` returns \`None\` and \`ModelBackend\` matches the username`,
          );
        } else {
          lines.push('None -');
          const u = byEmail ?? byName;
          why.push(
            u && !u.active
              ? `${lit(login)} belongs to the inactive grace, and both backends refuse inactive users`
              : u
                ? `${lit(login)} finds ${u.name}, but the password is wrong`
                : login.includes('@')
                  ? `${lit(login)} matches no email, and no username either`
                  : `${lit(login)} matches no username: \`ModelBackend\` compares usernames exactly`,
          );
        }
      }
      return {
        interesting: new Set(lines).size > 1,
        code: dbProgram(
          `${MIGRATE}
from django.contrib.auth import authenticate
from django.contrib.auth.backends import ModelBackend
from django.contrib.auth.models import User

class EmailBackend(ModelBackend):
    def authenticate(self, request, username=None, password=None, **kwargs):
        try:
            user = User.objects.get(email__iexact=username)
        except User.DoesNotExist:
            return None
        if user.check_password(password) and self.user_can_authenticate(user):
            return user
        return None

User.objects.create_user("ada", email="ada@example.com", password="s3cret")
User.objects.create_user("grace", email="grace@example.com", password="hopper"${graceInactive ? ', is_active=False' : ''})
for login, password in [${attempts.map(([l, p]) => `(${lit(l)}, ${lit(p)})`).join(', ')}]:
    user = authenticate(username=login, password=password)
    print(user, user.backend.rsplit(".", 1)[1] if user else "-")`,
          {
            ...auth,
            settings: [
              `AUTHENTICATION_BACKENDS=[
        "__main__.EmailBackend",
        "django.contrib.auth.backends.ModelBackend",
    ]`,
            ],
          },
        ),
        output: lines.join('\n'),
        why: `${sentences(why)} \`authenticate()\` records the backend that succeeded on \`user.backend\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-auth-password-change-sessions',
    difficulty: 4,
    language: 'python',
    hints: [
      'Each request compares the session’s stored hash with one derived from the current password hash in the database.',
      '`update_session_auth_hash()` keeps the current session valid after a password change.',
    ],
    count: 7,
    exclude: ['200 200\n302 302', '200 302'],
    params: (r) => {
      const loggedIn = r.sample(LOGIN_DEVICES, r.int(1, 3));
      return {
        loggedIn: LOGIN_DEVICES.filter((d) => loggedIn.includes(d)),
        mode: r.pick(['shell-save', 'shell-nosave', 'view', 'view-keep'] as const),
        changer: r.pick(loggedIn),
      };
    },
    render: ({ loggedIn, mode, changer }) => {
      const before = LOGIN_DEVICES.map((d) => (loggedIn.includes(d) ? 200 : 302));
      const after = LOGIN_DEVICES.map((d) => {
        if (!loggedIn.includes(d)) return 302;
        if (mode === 'shell-nosave') return 200;
        if (mode === 'view-keep' && d === changer) return 200;
        return 302;
      });
      const viaView = mode === 'view' || mode === 'view-keep';
      const change = viaView
        ? `${changer}.get("/change/")`
        : `ada.set_password("new-password")${mode === 'shell-save' ? '\nada.save()' : ''}`;
      const notIn = LOGIN_DEVICES.filter((d) => !loggedIn.includes(d));
      const why = [
        notIn.length
          ? `${list(notIn.map(tick))} never logged in, so ${notIn.length === 1 ? 'it is' : 'they are'} redirected (302) throughout`
          : '',
        mode === 'shell-save'
          ? 'after `set_password()` and `save()`, the hash in every session no longer matches, so all sessions are flushed'
          : mode === 'shell-nosave'
            ? '`set_password()` without `save()` changes only the object in memory; each request loads the user from the database, where nothing changed, so the sessions stay valid'
            : mode === 'view'
              ? `the view changes the password without \`update_session_auth_hash()\`, so even ${tick(changer)}, which made the change, is logged out on its next request`
              : `\`update_session_auth_hash()\` stores the new hash in ${tick(changer)}’s session, so only that device stays logged in`,
      ].filter(Boolean);
      return {
        code: dbProgram(
          `${MIGRATE}
${mode === 'view-keep' ? 'from django.contrib.auth import update_session_auth_hash\n' : ''}from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.http import HttpResponse
from django.test import Client
from django.urls import path

@login_required
def me(request):
    return HttpResponse(request.user.username)
${
  viaView
    ? `
@login_required
def change_password(request):
    request.user.set_password("new-password")
    request.user.save()${mode === 'view-keep' ? '\n    update_session_auth_hash(request, request.user)' : ''}
    return HttpResponse("changed")
`
    : ''
}
urlpatterns = [path("me/", me)${viaView ? ', path("change/", change_password)' : ''}]

ada = User.objects.create_user("ada", password="old-password")
laptop, phone, tablet = Client(), Client(), Client()
${loggedIn.map((d) => `${d}.force_login(ada)`).join('\n')}
print(laptop.get("/me/").status_code, phone.get("/me/").status_code, tablet.get("/me/").status_code)
${change}
print(laptop.get("/me/").status_code, phone.get("/me/").status_code, tablet.get("/me/").status_code)`,
          web(),
        ),
        output: `${before.join(' ')}\n${after.join(' ')}`,
        why: `${sentences(why)} \`AuthenticationMiddleware\` compares the hash stored in the session with one derived from the current password hash on every request.`,
      };
    },
  }),
];

// ================================================================ DRF serializers

const DRF_BLANK = 'This field may not be blank.';
const drfMaxLength = (n: number) => `Ensure this field has no more than ${n} characters.`;
const drfMin = (n: number) => `Ensure this value is greater than or equal to ${n}.`;
const DRF_INT = 'A valid integer is required.';
const EMAIL_INVALID = 'Enter a valid email address.';

type Val = string | number | undefined;
const isInt = (v: Val): v is number | string =>
  typeof v === 'number' || (typeof v === 'string' && /^-?\d+$/.test(v));

/** Python's str.title() for ASCII words separated by spaces. */
const title = (s: string): string =>
  s.toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());

const pyTuple = (items: readonly unknown[]): string => `(${items.map(py).join(', ')})`;

export const serializersGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'dj-drf-ser-validation',
    difficulty: 1,
    language: 'python',
    hints: [
      'A serializer validates incoming data like a form: `is_valid()`, then `validated_data` or `errors`.',
      'Fields are required unless `required=False` or a default is given.',
    ],
    count: 7,
    exclude: [
      "True\n{'username': 'ada', 'age': 36}",
      "False\n['age', 'username']\nThis field is required. | Ensure this value is greater than or equal to 13.",
    ],
    params: (r) => ({
      username: r.pick(['ada', '  grace  ', '   ', undefined, 'bartholomew', 'margaret'] as const),
      age: r.pick(['36', 9, 'ten', undefined, 21, '15'] as const),
      email: r.pick(['ada@example.com', 'ada(at)example.com', undefined, undefined] as const),
      maxLength: r.pick([6, 8, 10]),
      min: r.pick([13, 16, 18]),
    }),
    render: ({ username, age, email, maxLength, min }) => {
      const errors: Record<string, string> = {};
      const data: Record<string, unknown> = {};
      const why: string[] = [];
      if (username === undefined) {
        errors['username'] = REQUIRED;
        why.push('`username` is missing and required');
      } else if (username.trim() === '') {
        errors['username'] = DRF_BLANK;
        why.push(`${lit(username)} is only whitespace, so \`username\` is blank`);
      } else if (username.trim().length > maxLength) {
        errors['username'] = drfMaxLength(maxLength);
        why.push(
          `${lit(username)} has ${username.trim().length} characters, more than \`max_length=${maxLength}\``,
        );
      } else {
        data['username'] = username.trim();
        if (username.trim() !== username)
          why.push(`\`CharField\` trims ${lit(username)} to ${lit(username.trim())}`);
      }
      if (age === undefined) {
        errors['age'] = REQUIRED;
        why.push('`age` is missing and required');
      } else if (!isInt(age)) {
        errors['age'] = DRF_INT;
        why.push(`${lit(String(age))} is not an integer`);
      } else if (Number(age) < min) {
        errors['age'] = drfMin(min);
        why.push(`${age} is below \`min_value=${min}\``);
      } else {
        data['age'] = Number(age);
        if (typeof age === 'string') why.push(`${lit(age)} is converted to the integer ${age}`);
      }
      if (email === undefined) {
        // Explained below, only when the data is valid.
      } else if (!email.includes('@')) {
        errors['email'] = EMAIL_INVALID;
        why.push(`${lit(email)} is not a valid address`);
      } else {
        data['email'] = email;
      }
      const valid = Object.keys(errors).length === 0;
      const sortedErrors = Object.fromEntries(
        Object.entries(errors).sort(([a], [b]) => (a < b ? -1 : 1)),
      );
      return {
        code: djangoProgram(
          `from rest_framework import serializers

class SignupSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=${maxLength})
    age = serializers.IntegerField(min_value=${min})
    email = serializers.EmailField(required=False)

s = SignupSerializer(data=${dataLiteral([
            ['username', username],
            ['age', age],
            ['email', email],
          ])})
if s.is_valid():
    print(s.validated_data)
else:
    print({field: str(errors[0]) for field, errors in sorted(s.errors.items())})`,
          drf,
        ),
        interesting: !valid || why.length > 0 || email === undefined,
        output: valid ? py(data) : py(sortedErrors),
        why: `${sentences(why)} ${
          valid
            ? `Everything is valid, so the program prints \`validated_data\`${email === undefined ? ': the optional `email` was not sent and has no default, so it is simply left out' : ''}.`
            : 'Every field is validated and all problems are reported at once, keyed by field name.'
        }`.trim(),
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-ser-read-write-only',
    difficulty: 2,
    language: 'python',
    hints: [
      '`read_only` fields are ignored on input; `write_only` fields are left out of the output.',
      'An optional field without a default is simply missing from `validated_data` when not sent.',
    ],
    count: 7,
    exclude: [
      "{'email': 'ada@example.com', 'password': 's3cret'}\n{'id': 1, 'email': 'ada@example.com'}",
      "1 0\n{'id': 1, 'title': 'Dune', 'pages': 0}",
    ],
    params: (r) => ({
      role: r.pick(['default', 'read-only', 'optional'] as const),
      sendRole: r.chance(0.5),
      sendPassword: r.chance(0.8),
      user: r.pick(['ada', 'grace', 'linus', 'ken']),
      id: r.int(2, 9),
    }),
    render: ({ role, sendRole, sendPassword, user, id }) => {
      const valid = sendPassword;
      const data: Record<string, unknown> = {};
      if (valid) {
        data['username'] = user;
        data['password'] = 's3cret';
        if (role === 'default') data['role'] = sendRole ? 'admin' : 'member';
        if (role === 'optional' && sendRole) data['role'] = 'admin';
      }
      const declaration =
        role === 'default'
          ? 'serializers.CharField(default="member")'
          : role === 'read-only'
            ? 'serializers.CharField(read_only=True)'
            : 'serializers.CharField(required=False)';
      const roleWhy =
        role === 'default'
          ? sendRole
            ? 'the submitted `role` is kept'
            : '`role` was not sent, so its default "member" is used'
          : role === 'read-only'
            ? sendRole
              ? 'the read-only `role` ignores the submitted "admin"'
              : 'the read-only `role` takes no input'
            : sendRole
              ? 'the optional `role` keeps the submitted "admin"'
              : 'the optional `role` was not sent and has no default, so it is left out';
      return {
        code: djangoProgram(
          `from rest_framework import serializers

class AccountSerializer(serializers.Serializer):
    id = serializers.IntegerField(read_only=True)
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)
    role = ${declaration}

s = AccountSerializer(data=${dataLiteral([
            ['id', 99],
            ['username', user],
            ['password', sendPassword ? 's3cret' : undefined],
            ['role', sendRole ? 'admin' : undefined],
          ])})
print(s.is_valid(), dict(s.validated_data))
print(AccountSerializer({"id": ${id}, "username": ${lit(user)}, "password": "s3cret", "role": "owner"}).data)`,
          drf,
        ),
        output: `${pyBool(valid)} ${py(data)}\n${py({ id, username: user, role: 'owner' })}`,
        why: `${
          valid
            ? `The submitted \`id\` is read-only and dropped without an error; ${roleWhy}.`
            : 'The required `password` is missing, so validation fails and `validated_data` is an empty dictionary.'
        } On output, the write-only \`password\` is left out, while the read-only \`id\` and the \`role\` are included.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-ser-validate-methods',
    difficulty: 3,
    language: 'python',
    hints: [
      '`validate_<field>()` returns the value to keep; `validate()` checks several fields together.',
      'DRF calls `validate()` only when every field passed its own validation.',
    ],
    count: 7,
    exclude: ['True Django Con\nFalse end must be after start', "False ['start']"],
    params: (r) => {
      const values = [1, 3, 5, 5, 8, 'soon'] as const;
      return {
        rows: r
          .sample(['django con', 'PYCON us', '  web summit ', 'data day', 'API meetup'], 3)
          .map((name) => ({ name, start: r.pick(values), end: r.pick(values) })),
        transform: r.pick(['title', 'lower', 'upper'] as const),
        strict: r.chance(0.5),
      };
    },
    render: ({ rows, transform, strict }) => {
      const op = strict ? '<=' : '<';
      const lines: string[] = [];
      const why: string[] = [];
      const apply = (s: string) =>
        transform === 'title'
          ? title(s)
          : transform === 'lower'
            ? s.toLowerCase()
            : s.toUpperCase();
      for (const row of rows) {
        const bad = [row.start, row.end].some((v) => typeof v !== 'number');
        if (bad) {
          const fields = (['start', 'end'] as const).filter((f) => typeof row[f] !== 'number');
          lines.push(`errors ${py(fields.sort())}`);
          why.push(
            `${list(fields.map(tick))} ${fields.length === 1 ? 'is' : 'are'} not ${fields.length === 1 ? 'an integer' : 'integers'}, so \`validate()\` is never called`,
          );
          continue;
        }
        const s = row.start as number;
        const e = row.end as number;
        lines.push(`validate ${s} ${e}`);
        if (strict ? e <= s : e < s) {
          lines.push(`errors ['non_field_errors']`);
          why.push(
            `for ${s} and ${e}, \`validate()\` runs and rejects ${e} ${op} ${s} under \`non_field_errors\``,
          );
        } else {
          const name = apply(row.name.trim());
          lines.push(`ok ${name}`);
          why.push(`for ${s} and ${e}, \`validate()\` passes and the name becomes ${lit(name)}`);
        }
      }
      return {
        interesting:
          lines.some((l) => l.startsWith("errors ['s") || l.startsWith("errors ['e")) &&
          lines.some((l) => l.startsWith('validate')),
        code: djangoProgram(
          `from rest_framework import serializers

class EventSerializer(serializers.Serializer):
    name = serializers.CharField()
    start = serializers.IntegerField()
    end = serializers.IntegerField()

    def validate_name(self, value):
        return value.${transform}()

    def validate(self, attrs):
        print("validate", attrs["start"], attrs["end"])
        if attrs["end"] ${op} attrs["start"]:
            raise serializers.ValidationError("end must be after start")
        return attrs

for data in [
${rows
  .map(
    (row) =>
      `    ${dataLiteral([
        ['name', row.name],
        ['start', row.start],
        ['end', row.end],
      ])},`,
  )
  .join('\n')}
]:
    s = EventSerializer(data=data)
    if s.is_valid():
        print("ok", s.validated_data["name"])
    else:
        print("errors", sorted(s.errors))`,
          drf,
        ),
        output: lines.join('\n'),
        why: `${sentences(why)} \`CharField\` trims the name before \`validate_name()\` applies \`.${transform}()\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-ser-nested',
    difficulty: 3,
    language: 'python',
    hints: [
      'A nested serializer with `many=True` serializes a reverse relation as a list.',
      'The related manager follows the model’s default `ordering`.',
    ],
    count: 7,
    exclude: [
      "{'name': 'Ada', 'books': [{'title': 'Notes', 'author_name': 'Ada'}]}",
      "{'title': 'Notes', 'author': 1}\nFalse Invalid pk \"42\" - object does not exist.",
    ],
    params: (r) => {
      const titles = r.sample(
        ['Notes', 'Engines', 'Letters', 'Bernoulli', 'Analysis', 'Poems'],
        r.int(3, 4),
      );
      return {
        books: titles.map((t) => ({ title: t, author: r.pick(['ada', 'ada', 'grace'] as const) })),
        descending: r.chance(0.5),
        withId: r.chance(0.5),
        who: r.pick(['ada', 'grace'] as const),
      };
    },
    render: ({ books, descending, withId, who }) => {
      const names = { ada: 'Ada', grace: 'Grace' };
      const mine = books
        .map((b, i) => ({ ...b, id: i + 1 }))
        .filter((b) => b.author === who)
        .sort((a, b) => (a.title < b.title ? -1 : 1));
      if (descending) mine.reverse();
      const out = {
        name: names[who],
        books: mine.map((b) =>
          withId ? { id: b.id, title: b.title } : { title: b.title, author_name: names[who] },
        ),
      };
      return {
        interesting: mine.length >= 2 && mine.length < books.length,
        code: dbProgram(
          `from django.db import connection, models
from rest_framework import serializers

class Author(models.Model):
    name = models.CharField(max_length=50)

    class Meta:
        app_label = "library"

class Book(models.Model):
    title = models.CharField(max_length=100)
    author = models.ForeignKey(Author, on_delete=models.CASCADE, related_name="books")

    class Meta:
        ordering = [${lit(descending ? '-title' : 'title')}]
        app_label = "library"

with connection.schema_editor() as editor:
    editor.create_model(Author)
    editor.create_model(Book)

class BookSerializer(serializers.ModelSerializer):${withId ? '' : '\n    author_name = serializers.CharField(source="author.name", read_only=True)\n'}
    class Meta:
        model = Book
        fields = ${withId ? '["id", "title"]' : '["title", "author_name"]'}

class AuthorSerializer(serializers.ModelSerializer):
    books = BookSerializer(many=True, read_only=True)

    class Meta:
        model = Author
        fields = ["name", "books"]

ada = Author.objects.create(name="Ada")
grace = Author.objects.create(name="Grace")
${books.map((b) => `Book.objects.create(title=${lit(b.title)}, author=${b.author})`).join('\n')}
print(AuthorSerializer(${who}).data)`,
          drf,
        ),
        output: py(out),
        why: `\`books\` is the reverse relation from \`related_name="books"\`, so only ${names[who]}’s ${plural(mine.length, 'book')} appear, as a list of nested objects. \`Meta.ordering = ["${descending ? '-title' : 'title'}"]\` sorts them by title${descending ? ' in reverse' : ''}: ${mine.map((b) => b.title).join(', ')}.${withId ? ' The ids follow the order the books were created in.' : ' `source="author.name"` follows the foreign key back to the author.'}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-ser-model-serializer',
    difficulty: 3,
    language: 'python',
    hints: [
      '`unique=True` becomes a `UniqueValidator`; fields with `blank=True` or a model default are optional.',
      'The unique lookup is an exact match.',
    ],
    count: 6,
    exclude: [
      'False account with this email already exists.\nTrue free',
      "False ['title']\nTrue Dune 500",
    ],
    params: (r) => ({
      submissions: r.sample(
        [
          { email: 'ada@example.com' },
          { email: 'ADA@example.com', plan: 'pro' },
          { email: 'grace@example.com' },
          { email: 'grace@example.com', plan: 'team' },
          { plan: 'pro' },
          { email: 'ken@', plan: 'pro' },
          { email: 'ken@example.com', nickname: 'kt' },
        ] as { email?: string; plan?: string; nickname?: string }[],
        4,
      ),
    }),
    render: ({ submissions }) => {
      const stored = ['ada@example.com'];
      const lines: string[] = [];
      const why: string[] = [];
      for (const s of submissions) {
        const desc = s.email === undefined ? 'the data without an email' : lit(s.email);
        if (s.email === undefined) {
          lines.push(`error ${REQUIRED}`);
          why.push(
            `${desc} fails: \`email\` has no default and no \`blank=True\`, so it is required`,
          );
        } else if (!/^[^@]+@[^@]+\.[a-z]+$/.test(s.email)) {
          lines.push(`error ${EMAIL_INVALID}`);
          why.push(`${desc} is not a valid address`);
        } else if (stored.includes(s.email)) {
          lines.push('error account with this email already exists.');
          why.push(`${desc} is already taken`);
        } else {
          stored.push(s.email);
          const plan = s.plan ?? 'free';
          lines.push(`saved ${plan}`);
          why.push(
            `${desc} is new${stored.some((x) => x !== s.email && x.toLowerCase() === s.email!.toLowerCase()) ? ' (the exact lookup is case-sensitive here)' : ''}, so it is saved with plan ${lit(plan)}${s.plan ? '' : ' from the model default'}`,
          );
        }
      }
      return {
        interesting: lines.some((l) => l.includes('already')),
        code: dbProgram(
          `from django.db import connection, models
from rest_framework import serializers

class Account(models.Model):
    email = models.EmailField(unique=True)
    nickname = models.CharField(max_length=30, blank=True)
    plan = models.CharField(max_length=10, default="free")

    class Meta:
        app_label = "users"

with connection.schema_editor() as editor:
    editor.create_model(Account)

class AccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = Account
        fields = ["email", "nickname", "plan"]

Account.objects.create(email="ada@example.com")
for data in [
${submissions
  .map(
    (s) =>
      `    ${dataLiteral([
        ['email', s.email],
        ['nickname', s.nickname],
        ['plan', s.plan],
      ])},`,
  )
  .join('\n')}
]:
    s = AccountSerializer(data=data)
    if s.is_valid():
        print("saved", s.save().plan)
    else:
        print("error", s.errors["email"][0])`,
          drf,
        ),
        output: lines.join('\n'),
        why: `${sentences(why)} Duplicates are caught as validation errors, before any \`IntegrityError\`.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-ser-model-serializer',
    difficulty: 3,
    language: 'python',
    hints: [
      'With an instance and data, `save()` calls `update()` and changes only the fields in `validated_data`.',
      'A full update still requires every required field; `partial=True` validates only what was sent.',
    ],
    count: 6,
    exclude: [
      'False account with this email already exists.\nTrue free',
      "False ['title']\nTrue Dune 500",
    ],
    params: (r) => ({
      steps: Array.from({ length: r.int(2, 3) }, () => ({
        data: r.pick([
          { pages: 500 },
          { title: 'Dune Messiah' },
          { title: 'Emma', pages: 300 },
          { pages: -5 },
          { title: '' },
          {},
        ] as { title?: string; pages?: number }[]),
        partial: r.chance(0.5),
      })),
    }),
    render: ({ steps }) => {
      let book = { title: 'Dune', pages: 412 };
      const lines: string[] = [];
      const why: string[] = [];
      for (const { data, partial } of steps) {
        const errors: string[] = [];
        if (data.title === undefined && !partial) errors.push('title');
        if (data.title === '') errors.push('title');
        if (data.pages !== undefined && data.pages < 0) errors.push('pages');
        const kind = partial ? 'the partial update' : 'the full update';
        const sent = Object.keys(data).length
          ? Object.keys(data).map(tick).join(' and ')
          : 'no fields';
        if (errors.length) {
          lines.push(`errors ${py(errors.sort())}`);
          why.push(
            `${kind} with ${sent} fails: ${errors
              .map((f) =>
                f === 'pages'
                  ? '`pages` must be at least 0 (a `PositiveIntegerField`)'
                  : data.title === ''
                    ? '`title` may not be blank'
                    : '`title` is required in a full update',
              )
              .join(', ')}`,
          );
        } else {
          book = { ...book, ...data };
          lines.push(`saved ${pyTuple([book.title, book.pages])}`);
          why.push(
            `${kind} with ${sent} is valid${!partial && data.pages === undefined ? ' (`pages` has a model default, so it is optional, and the old value is kept)' : ''}, giving ${pyTuple([book.title, book.pages])}`,
          );
        }
      }
      return {
        interesting:
          lines.some((l) => l.startsWith('errors')) && lines.some((l) => l.startsWith('saved')),
        code: dbProgram(
          `from django.db import connection, models
from rest_framework import serializers

class Book(models.Model):
    title = models.CharField(max_length=100)
    pages = models.PositiveIntegerField(default=0)

    class Meta:
        app_label = "library"

with connection.schema_editor() as editor:
    editor.create_model(Book)

class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["title", "pages"]

book = Book.objects.create(title="Dune", pages=412)
for data, partial in [${steps
            .map(
              (s) =>
                `(${dataLiteral([
                  ['title', s.data.title],
                  ['pages', s.data.pages],
                ])}, ${pyBool(s.partial)})`,
            )
            .join(', ')}]:
    s = BookSerializer(book, data=data, partial=partial)
    if s.is_valid():
        s.save()
        print("saved", Book.objects.values_list("title", "pages").get())
    else:
        print("errors", sorted(s.errors))`,
          drf,
        ),
        output: lines.join('\n'),
        why: `${sentences(why)} \`update()\` sets only the fields in \`validated_data\`, so unsent fields keep their values.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-p') })),
  ...generatedOutputs({
    family: 'dj-drf-ser-context',
    difficulty: 3,
    language: 'python',
    hints: [
      'A `SerializerMethodField` calls `get_<name>(obj)`.',
      'Per-request values reach the serializer only through `context`.',
    ],
    count: 7,
    exclude: ['2.50 USD\n5.00 EUR', 'True ada False'],
    params: (r) => ({
      name: r.pick(['Pen', 'Mug', 'Lamp', 'Book', 'Chair']),
      cents: r.pick([125, 250, 399, 1050, 75, 1999]),
      rate: r.pick([undefined, 2, 3, 4]),
      currency: r.pick([undefined, 'EUR', 'GBP', 'JPY']),
    }),
    render: ({ name, cents, rate, currency }) => {
      const show = (rt: number, cur: string) => `${((cents * rt) / 100).toFixed(2)} ${cur}`;
      const first = show(1, 'USD');
      const second = show(rate ?? 1, currency ?? 'USD');
      const ctx = [
        ...(currency ? [`"currency": ${lit(currency)}`] : []),
        ...(rate ? [`"rate": ${rate}`] : []),
      ];
      return {
        interesting: ctx.length > 0,
        code: djangoProgram(
          `from rest_framework import serializers

class PriceSerializer(serializers.Serializer):
    name = serializers.CharField()
    cents = serializers.IntegerField()
    display = serializers.SerializerMethodField()

    def get_display(self, obj):
        rate = self.context.get("rate", 1)
        currency = self.context.get("currency", "USD")
        return f"{obj['cents'] * rate / 100:.2f} {currency}"

item = {"name": ${lit(name)}, "cents": ${cents}}
print(PriceSerializer(item).data["display"])
print(PriceSerializer(item, context={${ctx.join(', ')}}).data)`,
          drf,
        ),
        output: `${first}\n${py({ name, cents, display: second })}`,
        why: `Without a context, \`get_display()\` falls back to rate 1 and "USD": ${cents} / 100 = ${first}. With the context${rate ? `, ${cents} × ${rate} / 100` : ''} gives ${lit(second)}${!rate ? ' (no rate, so still 1)' : ''}${!currency ? ' (no currency, so still "USD")' : ''}. The method field is read-only and appears in \`data\` after the declared fields.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-ser-advanced-writes',
    difficulty: 3,
    language: 'python',
    hints: [
      '`many=True` validates each item; one invalid item makes the whole list invalid.',
      '`errors` is a list aligned with the input: an empty dictionary for each valid item.',
    ],
    count: 7,
    exclude: [
      "Lyon 1\n{'name': 'Acme', 'address': {'city': 'Lyon'}}",
      "False\n[[], ['name'], ['name']]",
    ],
    params: (r) => ({
      items: r.sample(
        [
          { name: 'web' },
          { name: 'framework' },
          {},
          { name: '' },
          { name: '   ' },
          { name: ' api ' },
          { name: 'python' },
          { name: 'sql' },
        ] as { name?: string }[],
        r.int(3, 4),
      ),
      maxLength: r.pick([4, 5, 6]),
    }),
    render: ({ items, maxLength }) => {
      const results = items.map((it) => {
        if (it.name === undefined)
          return { msg: REQUIRED, why: 'the item without a name is missing a required field' };
        const t = it.name.trim();
        if (t === '')
          return {
            msg: DRF_BLANK,
            why: `${lit(it.name)} is blank${it.name ? ' after trimming' : ''}`,
          };
        if (t.length > maxLength)
          return {
            msg: drfMaxLength(maxLength),
            why: `${lit(t)} has ${t.length} characters, more than ${maxLength}`,
          };
        return {
          msg: 'ok',
          why: `${lit(it.name)} is valid${t !== it.name ? ` (trimmed to ${lit(t)})` : ''}`,
        };
      });
      const valid = results.every((x) => x.msg === 'ok');
      return {
        interesting: !valid && results.some((x) => x.msg === 'ok'),
        code: djangoProgram(
          `from rest_framework import serializers

class TagSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=${maxLength})

s = TagSerializer(data=[${items.map((it) => dataLiteral([['name', it.name]])).join(', ')}], many=True)
print(s.is_valid())
print([str(e["name"][0]) if e else "ok" for e in s.errors])`,
          drf,
        ),
        output: `${pyBool(valid)}\n${py(results.map((x) => x.msg))}`,
        why: `${sentences(results.map((x) => x.why))} One invalid item makes the whole list invalid, and \`errors\` lines up with the input, with an empty dictionary (falsy, so "ok" here) for each valid item.`,
      };
    },
  }),
];
// ================================================================ DRF views

/** A Book model in the "library" app and its table, as in drf.ts. */
const BOOK_MODEL = `from django.db import connection, models

class Book(models.Model):
    title = models.CharField(max_length=100)
    pages = models.PositiveIntegerField(default=0)

    class Meta:
        app_label = "library"

with connection.schema_editor() as editor:
    editor.create_model(Book)`;

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'options';

const ROUTE_MODELS = [
  { model: 'Book', prefixes: ['books', 'novels', 'reads'] },
  { model: 'Article', prefixes: ['articles', 'posts', 'stories'] },
  { model: 'Movie', prefixes: ['movies', 'films'] },
  { model: 'Recipe', prefixes: ['recipes', 'dishes'] },
] as const;

interface ViewRequest {
  readonly method: 'get' | 'post' | 'patch' | 'delete';
  readonly id?: number;
  readonly label: string;
}

export const apiViewsGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'dj-drf-view-api-view',
    difficulty: 2,
    language: 'python',
    hints: [
      '`@api_view` lists the allowed methods; any other method gets 405.',
      'DRF answers OPTIONS itself, whatever the list says.',
    ],
    count: 7,
    exclude: ["{'hello': 'world'}\n201 {'got': 'hi'}\n405", "{'ok': True} 204 405"],
    params: (r) => {
      const allowed = ['GET', ...r.sample(['POST', 'DELETE'], r.int(0, 2))];
      const calls = r.sample(['get', 'post', 'put', 'patch', 'delete', 'options'] as Method[], 4);
      return { allowed, calls, count: r.int(2, 9) };
    },
    render: ({ allowed, calls, count }) => {
      const status = (m: Method): number => {
        if (m === 'options') return 200;
        if (!allowed.includes(m.toUpperCase())) return 405;
        return m === 'post' ? 201 : m === 'delete' ? 204 : 200;
      };
      const codes = calls.map(status);
      const why = calls.map((m, i) =>
        m === 'options'
          ? 'OPTIONS is always answered (200) with metadata about the view'
          : codes[i] === 405
            ? `${m.toUpperCase()} is not listed, so 405 Method Not Allowed`
            : `${m.toUpperCase()} reaches the view, which answers ${codes[i]}`,
      );
      return {
        interesting: codes.includes(405),
        code: djangoProgram(
          `from django.urls import path
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.test import APIClient

@api_view([${allowed.map(lit).join(', ')}])
def items(request):
    if request.method == "POST":
        return Response({"created": True}, status=201)
    if request.method == "DELETE":
        return Response(status=204)
    return Response({"count": ${count}})

urlpatterns = [path("items/", items)]

c = APIClient()
print(${calls.map((m) => `c.${m}("/items/").status_code`).join(', ')})`,
          api,
        ),
        output: codes.join(' '),
        why: `${sentences(why)}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-view-generic',
    difficulty: 2,
    language: 'python',
    hints: [
      '`ListCreateAPIView` lists on GET and creates on POST (201), validating with the serializer (400 if invalid).',
      'The list follows the queryset’s ordering.',
    ],
    count: 7,
    exclude: [
      "201\n201\n[{'id': 2, 'title': 'Dune', 'pages': 0}, {'id': 1, 'title': 'Emma', 'pages': 300}]",
      "[{'title': 'Dune'}]",
    ],
    params: (r) => {
      const titles = r.sample(['Emma', 'Dune', 'Ulysses', 'Beloved', 'Middlemarch', 'Hamlet'], 4);
      const posts = titles.map((t) => {
        const kind = r.pick(['pages', 'pages', 'no-pages', 'negative', 'no-title'] as const);
        return kind === 'pages'
          ? { title: t, pages: r.pick([120, 300, 412, 640, 88]) }
          : kind === 'no-pages'
            ? { title: t }
            : kind === 'negative'
              ? { title: t, pages: -r.int(1, 9) }
              : { pages: r.pick([150, 250]) };
      });
      return { posts, order: r.pick(['title', '-title', 'pages', '-pages', '-id']) };
    },
    render: ({ posts, order }) => {
      const created: { id: number; title: string; pages: number }[] = [];
      const codes: number[] = [];
      const why: string[] = [];
      for (const p of posts) {
        if (p.title === undefined) {
          codes.push(400);
          why.push(`the post without a title gets 400`);
        } else if ((p.pages ?? 0) < 0) {
          codes.push(400);
          why.push(`${lit(p.title)} with ${p.pages} pages gets 400 (\`pages\` must be at least 0)`);
        } else {
          created.push({ id: created.length + 1, title: p.title, pages: p.pages ?? 0 });
          codes.push(201);
          if (p.pages === undefined) why.push(`${lit(p.title)} gets the default 0 pages`);
        }
      }
      const field = order.replace('-', '') as 'title' | 'pages' | 'id';
      const pagesTie =
        field === 'pages' && new Set(created.map((b) => b.pages)).size < created.length;
      const sorted = [...created].sort((a, b) =>
        a[field] < b[field] ? -1 : a[field] > b[field] ? 1 : 0,
      );
      if (order.startsWith('-')) sorted.reverse();
      return {
        interesting: !pagesTie && codes.includes(400) && created.length >= 2,
        code: djangoProgram(
          `${BOOK_MODEL}

from django.urls import path
from rest_framework import generics, serializers
from rest_framework.test import APIClient

class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["id", "title", "pages"]

class BookList(generics.ListCreateAPIView):
    queryset = Book.objects.order_by(${lit(order)})
    serializer_class = BookSerializer

urlpatterns = [path("books/", BookList.as_view())]

c = APIClient()
posts = [
${posts
  .map(
    (p) =>
      `    ${dataLiteral([
        ['title', p.title],
        ['pages', p.pages],
      ])},`,
  )
  .join('\n')}
]
print(*[c.post("/books/", data, format="json").status_code for data in posts])
print(c.get("/books/").json())`,
          { ...api, db: true },
        ),
        output: `${codes.join(' ')}\n${py(sorted)}`,
        why: `${sentences(why)} Invalid posts never reach the database, so the saved books get ids 1 to ${created.length}. The list is ordered by \`${order}\`${order.startsWith('-') ? ' (descending)' : ''}.`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-view-routers',
    difficulty: 3,
    language: 'python',
    hints: [
      'Route names are `<basename>-list` and `<basename>-detail`.',
      'The basename defaults to the lowercase model name of the viewset’s `queryset`, not the URL prefix.',
    ],
    count: 7,
    exclude: ['/api/books/ /api/books/3/', "{'pages': 800}\n405\n204 0"],
    params: (r) => {
      const m = r.pick(ROUTE_MODELS);
      const prefix = r.pick(m.prefixes);
      const basename = r.chance(0.35) ? r.pick(['item', 'entry', 'work']) : undefined;
      const lower = m.model.toLowerCase();
      const names = r.sample(
        [
          `${lower}-list`,
          `${lower}-detail`,
          `${prefix}-list`,
          ...(basename ? [`${basename}-list`, `${basename}-detail`] : []),
          'api-root',
        ],
        3,
      );
      if (new Set(names).size < 3) return undefined;
      return {
        model: m.model,
        prefix,
        basename,
        names,
        root: r.pick(['api/', 'v1/', 'api/v2/']),
        id: r.int(2, 9),
      };
    },
    render: ({ model, prefix, basename, names, root, id }) => {
      const base = basename ?? model.toLowerCase();
      const resolve = (name: string): string => {
        if (name === 'api-root') return `/${root}`;
        if (name === `${base}-list`) return `/${root}${prefix}/`;
        if (name === `${base}-detail`) return `/${root}${prefix}/${id}/`;
        return 'no match';
      };
      const results = names.map(resolve);
      const why = names.map((n, i) =>
        n === 'api-root'
          ? `\`DefaultRouter\` also names its root view \`api-root\`, at ${tick(results[i]!)}`
          : results[i] === 'no match'
            ? `\`${n}\` does not exist, so \`reverse()\` raises \`NoReverseMatch\``
            : `\`${n}\` is ${tick(results[i]!)}`,
      );
      return {
        interesting:
          results.includes('no match') &&
          results.some((x, i) => x !== 'no match' && names[i] !== 'api-root'),
        code: djangoProgram(
          `from django.db import models
from django.urls import NoReverseMatch, include, path, reverse
from rest_framework import routers, viewsets

class ${model}(models.Model):
    title = models.CharField(max_length=100)

    class Meta:
        app_label = "library"

class ${model}ViewSet(viewsets.ModelViewSet):
    queryset = ${model}.objects.all()

router = routers.DefaultRouter()
router.register(${lit(prefix)}, ${model}ViewSet${basename ? `, basename=${lit(basename)}` : ''})
urlpatterns = [path(${lit(root)}, include(router.urls))]

for name in [${names.map(lit).join(', ')}]:
    try:
        print(name, reverse(name, args=[${id}]) if name.endswith("detail") else reverse(name))
    except NoReverseMatch:
        print(name, "no match")`,
          { ...api },
        ),
        output: names.map((n, i) => `${n} ${results[i]}`).join('\n'),
        why: `${
          basename
            ? `The explicit \`basename="${basename}"\` names the routes \`${basename}-list\` and \`${basename}-detail\`.`
            : `Without a basename, the router takes it from the queryset’s model, \`${model}\`, so the routes are \`${base}-list\` and \`${base}-detail\`, whatever the prefix ${lit(prefix)} says.`
        } ${sentences(why)}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-view-routers',
    difficulty: 3,
    language: 'python',
    hints: [
      '`@action(detail=True)` adds `/<prefix>/<pk>/<name>/`; `detail=False` adds `/<prefix>/<name>/`.',
      'An action accepts only its listed methods.',
    ],
    count: 6,
    exclude: ['/api/books/ /api/books/3/', "{'pages': 800}\n405\n204 0"],
    params: (r) => ({
      detail: r.chance(0.5),
      factor: r.int(2, 4),
      books: r.int(1, 2),
      pages: r.pick([100, 120, 250, 300]),
      calls: r.sample(
        [
          ['post', '/api/books/1/scale/'],
          ['post', '/api/books/1/scale/'],
          ['get', '/api/books/1/scale/'],
          ['post', '/api/books/scale/'],
          ['get', '/api/books/scale/'],
          ['post', '/api/books/7/scale/'],
        ] as const,
        3,
      ),
    }),
    render: ({ detail, factor, books, pages, calls }) => {
      const values = Array.from({ length: books }, (_, i) => pages + i * 50);
      const lines: string[] = [];
      const why: string[] = [];
      for (const [method, url] of calls) {
        const detailUrl = /\/books\/\d+\/scale\/$/.test(url);
        const id = detailUrl ? Number(/books\/(\d+)\//.exec(url)![1]) : undefined;
        let code: number;
        if (detail) {
          if (detailUrl) {
            if (method !== 'post') {
              code = 405;
              why.push(`${method.toUpperCase()} ${url} is 405: the action accepts only POST`);
            } else if (id! > books) {
              code = 404;
              why.push(`POST ${url} is 404: \`get_object()\` finds no book ${id}`);
            } else {
              values[id! - 1] = values[id! - 1]! * factor;
              code = 200;
              why.push(`POST ${url} multiplies book ${id}’s pages by ${factor}`);
            }
          } else {
            code = method === 'get' ? 404 : 405;
            why.push(
              method === 'get'
                ? `GET ${url} matches the detail route with pk "scale", and no such book exists: 404`
                : `POST ${url} matches the detail route with pk "scale", which does not accept POST: 405`,
            );
          }
        } else if (detailUrl) {
          code = 404;
          why.push(
            `${method.toUpperCase()} ${url} is 404: a \`detail=False\` action has no per-book URL`,
          );
        } else if (method !== 'post') {
          code = 405;
          why.push(`GET ${url} is 405: the action accepts only POST`);
        } else {
          for (let i = 0; i < values.length; i++) values[i] = values[i]! * factor;
          code = 200;
          why.push(`POST ${url} multiplies every book’s pages by ${factor}`);
        }
        lines.push(`${method.toUpperCase()} ${url} ${code}`);
      }
      lines.push(py(values));
      const body = detail
        ? `    @action(detail=True, methods=["post"])
    def scale(self, request, pk=None):
        book = self.get_object()
        book.pages *= ${factor}
        book.save()
        return Response({"pages": book.pages})`
        : `    @action(detail=False, methods=["post"])
    def scale(self, request):
        updated = Book.objects.update(pages=F("pages") * ${factor})
        return Response({"updated": updated})`;
      return {
        interesting: lines.some((l) => / 200$/.test(l)) && lines.some((l) => / 40\d$/.test(l)),
        code: djangoProgram(
          `${BOOK_MODEL}

${detail ? '' : 'from django.db.models import F\n'}from django.urls import include, path
from rest_framework import routers, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.test import APIClient

class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["id", "title", "pages"]

class BookViewSet(viewsets.ModelViewSet):
    queryset = Book.objects.all()
    serializer_class = BookSerializer

${body}

router = routers.DefaultRouter()
router.register("books", BookViewSet)
urlpatterns = [path("api/", include(router.urls))]

${values.map((v, i) => `Book.objects.create(title=${lit(['Dune', 'Emma'][i]!)}, pages=${Array.from({ length: books }, (_, j) => pages + j * 50)[i]})`).join('\n')}
c = APIClient()
for method, url in [${calls.map(([m, u]) => `(${lit(m)}, ${lit(u)})`).join(', ')}]:
    print(method.upper(), url, getattr(c, method)(url).status_code)
print(list(Book.objects.order_by("id").values_list("pages", flat=True)))`,
          { ...api, db: true },
        ),
        output: lines.join('\n'),
        why: `${sentences(why)} The router builds the action URLs from the method name, \`scale\`.`,
      };
    },
  }).map((q) => ({ ...q, id: q.id.replace('-gen-', '-gen-a') })),
  ...generatedOutputs({
    family: 'dj-drf-view-hooks',
    difficulty: 3,
    language: 'python',
    hints: [
      '`AnonRateThrottle` identifies anonymous clients by IP address.',
      'Requests over the rate get 429 Too Many Requests with a `Retry-After` header.',
    ],
    count: 6,
    exclude: ['[200, 200, 429] True', "{'id': 1, 'text': 'hi', 'owner': 'ada'}\n[]"],
    params: (r) => ({
      rate: r.int(1, 4),
      unit: r.pick(['min', 'hour', 'day']),
      who: Array.from({ length: r.int(3, 6) }, () => r.pick(['a', 'b'] as const)),
    }),
    render: ({ rate, unit, who }) => {
      const codes = who.map((_, i) => (i < rate ? 200 : 429));
      const last = codes[codes.length - 1] === 429;
      return {
        interesting: who.includes('a') && who.includes('b') && codes.includes(429),
        code: djangoProgram(
          `from django.urls import path
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.test import APIClient

@api_view(["GET"])
def search(request):
    return Response({"results": []})

urlpatterns = [path("search/", search)]

a, b = APIClient(), APIClient()
responses = [${who.map((c) => `${c}.get("/search/")`).join(', ')}]
print([r.status_code for r in responses], "Retry-After" in responses[-1])`,
          {
            ...api,
            settings: [
              `REST_FRAMEWORK={
        "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.AnonRateThrottle"],
        "DEFAULT_THROTTLE_RATES": {"anon": "${rate}/${unit}"},
    }`,
            ],
          },
        ),
        output: `${py(codes)} ${pyBool(last)}`,
        why: `Both test clients send from the same address (127.0.0.1), so \`AnonRateThrottle\` counts them together: the rate allows ${plural(rate, 'request')} per ${unit === 'min' ? 'minute' : unit}, so the remaining ${codes.length - rate} get 429 Too Many Requests. ${last ? 'The last response is a 429, which carries `Retry-After`.' : ''}`.trim(),
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-drf-view-per-action',
    difficulty: 4,
    language: 'python',
    hints: [
      '`get_permissions()` can return different permissions for each `self.action`.',
      'Permissions are checked before the object is looked up: a denied request gets 403 even for a missing object.',
    ],
    count: 7,
    exclude: ['200 403 201', "['id', 'title'] ['id', 'title', 'pages']"],
    params: (r) => {
      const [read, write] = r.pick([
        ['AllowAny', 'IsAuthenticated'],
        ['AllowAny', 'IsAdminUser'],
        ['IsAuthenticated', 'IsAdminUser'],
      ] as const);
      const pool: ViewRequest[] = [
        { method: 'get', label: 'list' },
        { method: 'get', id: 1, label: 'retrieve 1' },
        { method: 'get', id: 9, label: 'retrieve 9' },
        { method: 'post', label: 'create' },
        { method: 'patch', id: 1, label: 'update 1' },
        { method: 'delete', id: 1, label: 'delete 1' },
        { method: 'delete', id: 9, label: 'delete 9' },
      ];
      return {
        read,
        write,
        user: r.pick(['anon', 'member', 'staff'] as const),
        requests: r.sample(pool, 4),
      };
    },
    render: ({ read, write, user, requests }) => {
      const allowed = (perm: string) =>
        perm === 'AllowAny' || (perm === 'IsAuthenticated' ? user !== 'anon' : user === 'staff');
      const ids = new Set([1]);
      let next = 2;
      const codes: number[] = [];
      const why: string[] = [];
      for (const q of requests) {
        const isRead = q.method === 'get';
        const perm = isRead ? read : write;
        const action =
          q.method === 'get'
            ? q.id
              ? 'retrieve'
              : 'list'
            : q.method === 'post'
              ? 'create'
              : q.method === 'patch'
                ? 'partial_update'
                : 'destroy';
        let code: number;
        if (!allowed(perm)) {
          code = 403;
          why.push(`\`${action}\` needs \`${perm}\`: 403`);
        } else if (q.id !== undefined && !ids.has(q.id)) {
          code = 404;
          why.push(`\`${action}\` is allowed, but book ${q.id} does not exist: 404`);
        } else {
          code = q.method === 'post' ? 201 : q.method === 'delete' ? 204 : 200;
          if (q.method === 'post') ids.add(next++);
          if (q.method === 'delete') ids.delete(q.id!);
          why.push(`\`${action}\` is allowed: ${code}`);
        }
        codes.push(code);
      }
      const userLine =
        user === 'anon'
          ? ''
          : `c.force_authenticate(User(username=${user === 'staff' ? '"root", is_staff=True' : '"ada"'}))\n`;
      const call = (q: ViewRequest) => {
        const url = q.id ? `/books/${q.id}/` : '/books/';
        const data =
          q.method === 'post'
            ? ', {"title": "Emma"}, format="json"'
            : q.method === 'patch'
              ? ', {"title": "Dune II"}, format="json"'
              : '';
        return `c.${q.method}("${url}"${data}).status_code`;
      };
      return {
        interesting: codes.includes(403) && codes.some((c) => c !== 403),
        code: djangoProgram(
          `from django.contrib.auth.models import User
from django.db import connection, models
from django.urls import include, path
from rest_framework import permissions, routers, serializers, viewsets
from rest_framework.test import APIClient

class Book(models.Model):
    title = models.CharField(max_length=100)

    class Meta:
        app_label = "library"

with connection.schema_editor() as editor:
    editor.create_model(Book)

class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = ["id", "title"]

class BookViewSet(viewsets.ModelViewSet):
    queryset = Book.objects.all()
    serializer_class = BookSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [permissions.${read}()]
        return [permissions.${write}()]

router = routers.DefaultRouter()
router.register("books", BookViewSet)
urlpatterns = [path("", include(router.urls))]

Book.objects.create(title="Dune")
c = APIClient()
${userLine}print(${requests.map(call).join(', ')})`,
          { ...api, db: true },
        ),
        output: codes.join(' '),
        why: `The client is ${user === 'anon' ? 'anonymous' : user === 'staff' ? 'a staff user' : 'a logged-in user without staff status'}; reads need \`${read}\`, writes \`${write}\`. ${sentences(why)}`,
      };
    },
  }),
];
// ================================================================ testing

type Outcome = 'pass' | 'fail' | 'error';

interface PoolTest {
  readonly name: string;
  /** Lines of the test body, without indentation. */
  readonly body: readonly string[];
  readonly outcome: Outcome;
  readonly why: string;
}

const testMethods = (tests: readonly PoolTest[]): string =>
  tests
    .map(
      (t) => `    def ${t.name}(self):\n${t.body.map((l) => (l ? `        ${l}` : '')).join('\n')}`,
    )
    .join('\n\n');

const counts = (tests: readonly PoolTest[]): string =>
  `${tests.length} ${tests.filter((t) => t.outcome === 'fail').length} ${tests.filter((t) => t.outcome === 'error').length}`;

const OUTCOME_WORDS: Record<Outcome, string> = {
  pass: 'passes',
  fail: 'fails',
  error: 'ends with an error',
};

const testWhy = (tests: readonly PoolTest[]): string => {
  const f = tests.filter((t) => t.outcome === 'fail').length;
  const e = tests.filter((t) => t.outcome === 'error').length;
  return `${tests.map((t) => `\`${t.name}\` ${OUTCOME_WORDS[t.outcome]}: ${t.why}.`).join(' ')} So ${tests.length} tests ran, with ${plural(f, 'failure')} and ${plural(e, 'error')}: a failed assertion is a failure, any other exception an error.`;
};

/** Picks `n` tests from a pool, keeping their pool order, with at least one that does not pass. */
const pickTests = (
  r: { sample<T>(items: readonly T[], count: number): T[] },
  pool: readonly PoolTest[],
  n: number,
): PoolTest[] | undefined => {
  const chosen = r.sample(pool, n);
  const names = new Set(chosen.map((t) => t.name));
  if (names.size < n) return undefined;
  const ordered = pool.filter((t) => chosen.includes(t));
  if (ordered.every((t) => t.outcome === 'pass')) return undefined;
  return ordered;
};

const CLIENT_POOL = (version: string, old: string): PoolTest[] => [
  {
    name: 'test_home_status',
    body: ['self.assertEqual(self.client.get("/").status_code, 200)'],
    outcome: 'pass',
    why: 'the home page answers 200',
  },
  {
    name: 'test_missing_is_404',
    body: ['self.assertEqual(self.client.get("/nope/").status_code, 404)'],
    outcome: 'pass',
    why: '`/nope/` matches no URL, so it answers 404',
  },
  {
    name: 'test_missing_is_200',
    body: ['self.assertEqual(self.client.get("/nope/").status_code, 200)'],
    outcome: 'fail',
    why: '`/nope/` answers 404, not 200',
  },
  {
    name: 'test_heading',
    body: ['self.assertContains(self.client.get("/"), "Welcome")'],
    outcome: 'pass',
    why: 'the page is 200 and contains "Welcome"',
  },
  {
    name: 'test_goodbye',
    body: ['self.assertContains(self.client.get("/"), "Goodbye")'],
    outcome: 'fail',
    why: 'the text "Goodbye" is not in the page',
  },
  {
    name: 'test_contains_on_404',
    body: ['self.assertContains(self.client.get("/nope/"), "Welcome")'],
    outcome: 'fail',
    why: '`assertContains` also expects status 200, and `/nope/` answers 404',
  },
  {
    name: 'test_no_error_text',
    body: ['self.assertNotContains(self.client.get("/"), "Error")'],
    outcome: 'pass',
    why: 'the page does not contain "Error"',
  },
  {
    name: 'test_post_home',
    body: ['self.assertEqual(self.client.post("/").status_code, 200)'],
    outcome: 'pass',
    why: 'a plain function view accepts POST too',
  },
  {
    name: 'test_post_version_405',
    body: ['self.assertEqual(self.client.post("/version/").status_code, 405)'],
    outcome: 'fail',
    why: 'the plain function view accepts POST and answers 200; nothing restricts the method',
  },
  {
    name: 'test_version',
    body: [`self.assertEqual(self.client.get("/version/").json(), {"version": ${lit(version)}})`],
    outcome: 'pass',
    why: '`.json()` parses the JSON body',
  },
  {
    name: 'test_old_version',
    body: [`self.assertEqual(self.client.get("/version/").json()["version"], ${lit(old)})`],
    outcome: 'fail',
    why: `the view returns ${lit(version)}, not ${lit(old)}`,
  },
  {
    name: 'test_home_json',
    body: ['self.assertEqual(self.client.get("/").json(), {})'],
    outcome: 'error',
    why: 'the home page is HTML, so `.json()` raises `ValueError` before the assertion runs',
  },
  {
    name: 'test_content_type',
    body: ['self.assertEqual(self.client.get("/version/")["Content-Type"], "application/json")'],
    outcome: 'pass',
    why: '`JsonResponse` sets `Content-Type: application/json`',
  },
  {
    name: 'test_release_key',
    body: ['self.assertTrue(self.client.get("/version/").json()["release"])'],
    outcome: 'error',
    why: 'the JSON has no `"release"` key, so a `KeyError` is raised',
  },
];

const API_POOL: readonly PoolTest[] = [
  {
    name: 'test_read_anonymous',
    body: ['self.assertEqual(self.client.get("/notes/").status_code, 200)'],
    outcome: 'pass',
    why: '`IsAuthenticatedOrReadOnly` lets anyone read',
  },
  {
    name: 'test_write_anonymous_401',
    body: [
      'response = self.client.post("/notes/", {"text": "hi"}, format="json")',
      'self.assertEqual(response.status_code, 401)',
    ],
    outcome: 'fail',
    why: 'with the default authentication classes (session first) an anonymous write gets 403, not 401',
  },
  {
    name: 'test_write_anonymous_403',
    body: [
      'response = self.client.post("/notes/", {"text": "hi"}, format="json")',
      'self.assertEqual(response.status_code, 403)',
    ],
    outcome: 'pass',
    why: 'anonymous writes are refused with 403',
  },
  {
    name: 'test_write_logged_in',
    body: [
      'self.client.force_authenticate(User.objects.create_user("ada"))',
      'response = self.client.post("/notes/", {"text": "hi"}, format="json")',
      'self.assertEqual(response.status_code, 201)',
    ],
    outcome: 'pass',
    why: 'an authenticated POST reaches the view, which answers 201',
  },
  {
    name: 'test_write_data',
    body: [
      'self.client.force_authenticate(User.objects.create_user("ada"))',
      'response = self.client.post("/notes/", {"text": "hi"}, format="json")',
      'self.assertEqual(response.data, {"text": "hi"})',
    ],
    outcome: 'pass',
    why: '`response.data` is the data the view returned',
  },
  {
    name: 'test_put_anonymous_405',
    body: ['self.assertEqual(self.client.put("/notes/").status_code, 405)'],
    outcome: 'fail',
    why: 'permissions are checked before the method: an anonymous PUT is refused with 403 first',
  },
  {
    name: 'test_put_logged_in_405',
    body: [
      'self.client.force_authenticate(User.objects.create_user("ada"))',
      'self.assertEqual(self.client.put("/notes/").status_code, 405)',
    ],
    outcome: 'pass',
    why: 'once the permission check passes, PUT is not in `@api_view`, so 405',
  },
  {
    name: 'test_missing_text',
    body: [
      'self.client.force_authenticate(User.objects.create_user("ada"))',
      'self.client.post("/notes/", {}, format="json")',
    ],
    outcome: 'error',
    why: '`request.data["text"]` raises `KeyError` in the view, and the test client re-raises it',
  },
  {
    name: 'test_write_again',
    body: [
      'response = self.client.post("/notes/", {"text": "again"}, format="json")',
      'self.assertEqual(response.status_code, 201)',
    ],
    outcome: 'fail',
    why: 'every test gets a fresh `self.client`, so no earlier `force_authenticate()` carries over: 403',
  },
];

interface QuerySnippet {
  readonly name: string;
  readonly lines: readonly string[];
  readonly real: (n: number) => number;
  readonly wrong: (n: number) => number;
  readonly why: (n: number) => string;
}

const QUERY_SNIPPETS: readonly QuerySnippet[] = [
  {
    name: 'test_plain_loop',
    lines: ['[b.author.name for b in Book.objects.all()]'],
    real: (n) => 1 + n,
    wrong: () => 1,
    why: (n) => `1 query for the books plus 1 per author: ${1 + n}`,
  },
  {
    name: 'test_select_related',
    lines: ['[b.author.name for b in Book.objects.select_related("author")]'],
    real: () => 1,
    wrong: () => 2,
    why: () => '`select_related` joins the authors into a single query',
  },
  {
    name: 'test_prefetch',
    lines: ['[len(a.book_set.all()) for a in Author.objects.prefetch_related("book_set")]'],
    real: () => 2,
    wrong: () => 1,
    why: () => '`prefetch_related` runs 2 queries: the authors, then all their books',
  },
  {
    name: 'test_count_in_loop',
    lines: ['[a.book_set.count() for a in Author.objects.all()]'],
    real: (n) => 1 + n,
    wrong: () => 2,
    why: (n) => `\`count()\` on a related manager always asks the database: 1 + ${n} = ${1 + n}`,
  },
  {
    name: 'test_values',
    lines: ['list(Book.objects.values("author__name"))'],
    real: () => 1,
    wrong: () => 2,
    why: () => '`values("author__name")` joins the author table into one query',
  },
  {
    name: 'test_unevaluated',
    lines: ['Book.objects.filter(author__name="Ada")'],
    real: () => 0,
    wrong: () => 1,
    why: () => 'a queryset is lazy, and this one is never evaluated: 0 queries',
  },
  {
    name: 'test_cached',
    lines: ['books = Book.objects.all()', 'list(books)', 'list(books)'],
    real: () => 1,
    wrong: () => 2,
    why: () => 'the second `list(books)` reuses the queryset’s result cache: 1 query',
  },
  {
    name: 'test_two_querysets',
    lines: ['list(Book.objects.all())', 'list(Book.objects.all())'],
    real: () => 2,
    wrong: () => 1,
    why: () => 'each `Book.objects.all()` is a new queryset with its own query: 2',
  },
  {
    name: 'test_author_ids',
    lines: ['[b.author_id for b in Book.objects.all()]'],
    real: () => 1,
    wrong: (n) => 1 + n,
    why: () => '`author_id` is a column of the book row, so no author is loaded: 1 query',
  },
];

const AUTHOR_NAMES = ['Ada', 'Grace', 'Linus', 'Ken', 'Barbara'] as const;

export const djTestingGenerated: readonly QuestionSource[] = [
  ...generatedOutputs({
    family: 'dj-test-client',
    difficulty: 1,
    language: 'python',
    hints: [
      '`self.client` is a test client that sends requests through Django’s full handler.',
      'The program prints: tests run, failures, errors.',
    ],
    count: 7,
    exclude: ['3 1 0', '2 1 0'],
    params: (r) => {
      const version = r.pick(['1.4.0', '2.0.1', '3.2.0']);
      const tests = pickTests(r, CLIENT_POOL(version, r.pick(['1.0.0', '0.9.0'])), r.int(3, 4));
      return tests ? { tests, version } : undefined;
    },
    render: ({ tests, version }) => ({
      code: djangoProgram(
        `${RUN}

from django.http import HttpResponse, JsonResponse
from django.test import SimpleTestCase
from django.urls import path

def home(request):
    return HttpResponse("<h1>Welcome</h1>")

def version(request):
    return JsonResponse({"version": ${lit(version)}})

urlpatterns = [path("", home), path("version/", version)]

class SiteTests(SimpleTestCase):
${testMethods(tests)}

run(SiteTests)`,
        { urls: true },
      ),
      output: counts(tests),
      why: testWhy(tests),
    }),
  }),
  ...generatedOutputs({
    family: 'dj-test-api',
    difficulty: 3,
    language: 'python',
    hints: [
      '`APITestCase` gives each test a new `APIClient` as `self.client`.',
      'DRF checks permissions before it looks for a handler for the method.',
    ],
    count: 7,
    exclude: ['2 1 0', '3 1 0'],
    params: (r) => {
      const tests = pickTests(r, API_POOL, r.int(3, 4));
      return tests ? { tests } : undefined;
    },
    render: ({ tests }) => ({
      code: dbProgram(
        `${RUN}

from django.contrib.auth.models import User
from django.core.management import call_command
from django.urls import path
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticatedOrReadOnly
from rest_framework.response import Response
from rest_framework.test import APITestCase

call_command("migrate", verbosity=0)

@api_view(["GET", "POST"])
@permission_classes([IsAuthenticatedOrReadOnly])
def notes(request):
    if request.method == "POST":
        return Response({"text": request.data["text"]}, status=201)
    return Response([])

urlpatterns = [path("notes/", notes)]

class NoteTests(APITestCase):
${testMethods(tests)}

run(NoteTests)`,
        api,
      ),
      output: counts(tests),
      why: testWhy(tests),
    }),
  }),
  ...generatedOutputs({
    family: 'dj-test-assert-num-queries',
    difficulty: 4,
    language: 'python',
    hints: [
      '`assertNumQueries(n)` fails when the block runs any other number of queries.',
      'Count the queries: a lazy queryset runs none until evaluated; related lookups in a loop run one each.',
    ],
    count: 6,
    exclude: ['2 1 0', '3 1 0'],
    params: (r) => {
      const n = r.int(2, 5);
      const chosen = r.sample(QUERY_SNIPPETS, r.int(3, 4));
      const snippets = QUERY_SNIPPETS.filter((s) => chosen.includes(s)).map((s) => ({
        s,
        claim: r.chance(0.5) ? s.real(n) : s.wrong(n),
      }));
      return { n, snippets };
    },
    render: ({ n, snippets }) => {
      const tests: PoolTest[] = snippets.map(({ s, claim }) => ({
        name: s.name,
        body: [`with self.assertNumQueries(${claim}):`, ...s.lines.map((l) => `    ${l}`)],
        outcome: s.real(n) === claim ? 'pass' : 'fail',
        why: `${s.why(n)}${s.real(n) === claim ? '' : `, not ${claim}`}`,
      }));
      return {
        interesting: tests.some((t) => t.outcome === 'fail'),
        code: dbProgram(`${RUN}

from django.db import connection, models
from django.test import TestCase

class Author(models.Model):
    name = models.CharField(max_length=50)

    class Meta:
        app_label = "shop"

class Book(models.Model):
    author = models.ForeignKey(Author, on_delete=models.CASCADE)

    class Meta:
        app_label = "shop"

with connection.schema_editor() as editor:
    editor.create_model(Author)
    editor.create_model(Book)

class QueryTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        for name in [${AUTHOR_NAMES.slice(0, n).map(lit).join(', ')}]:
            Book.objects.create(author=Author.objects.create(name=name))

${testMethods(tests)}

run(QueryTests)`),
        output: counts(tests),
        why: `There are ${n} authors with one book each. ${testWhy(tests)}`,
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-test-test-case-types',
    difficulty: 4,
    language: 'python',
    hints: [
      '`TestCase` rolls back each test’s database changes; `SimpleTestCase` forbids database queries.',
      'Module-level Python state is not rolled back, and `on_commit` callbacks never run unless captured.',
    ],
    count: 5,
    exclude: ['2 1 0'],
    params: (r) => {
      const simple = r.chance(0.35);
      const pool = ['a', 'b', 'c', 'd', 'e', 'f'].filter((t) => !(simple && t === 'd'));
      const chosen = r.sample(pool, r.int(3, 4)).sort();
      return { simple, chosen, claim: r.pick([0, 2]) };
    },
    render: ({ simple, chosen, claim }) => {
      let sent: string[] = [];
      const tests: PoolTest[] = [];
      const db =
        'database queries are forbidden in `SimpleTestCase`, so the query fails with an `AssertionError`';
      for (const t of chosen) {
        if (t === 'a') {
          tests.push({
            name: 'test_a_create_two',
            body: [
              'Order.objects.create(email="a@example.com")',
              'Order.objects.create(email="b@example.com")',
              'self.assertEqual(Order.objects.count(), 2)',
            ],
            outcome: simple ? 'fail' : 'pass',
            why: simple ? db : 'it sees its own two rows',
          });
        } else if (t === 'b') {
          const pass = !simple && claim === 0;
          tests.push({
            name: 'test_b_count',
            body: [`self.assertEqual(Order.objects.count(), ${claim})`],
            outcome: pass ? 'pass' : 'fail',
            why: simple
              ? db
              : claim === 0
                ? 'each test’s changes are rolled back, so the table is empty'
                : chosen.includes('a')
                  ? 'the rows from `test_a_create_two` were rolled back, so the count is 0'
                  : 'nothing created rows in this test, so the count is 0',
          });
        } else if (t === 'c') {
          tests.push({
            name: 'test_c_plain_on_commit',
            body: ['place_order("c@example.com")', 'self.assertEqual(sent, ["c@example.com"])'],
            outcome: 'fail',
            why: simple
              ? db
              : '`TestCase` never commits, so the `on_commit` callback does not run and `sent` is unchanged',
          });
        } else if (t === 'd') {
          sent = [...sent, 'd@example.com'];
          tests.push({
            name: 'test_d_captured',
            body: [
              'with self.captureOnCommitCallbacks(execute=True):',
              '    place_order("d@example.com")',
              'self.assertEqual(sent, ["d@example.com"])',
            ],
            outcome: 'pass',
            why: '`captureOnCommitCallbacks(execute=True)` runs the callback when the block exits',
          });
        } else if (t === 'e') {
          tests.push({
            name: 'test_e_pure',
            body: ['self.assertEqual("Django".lower(), "django")'],
            outcome: 'pass',
            why: 'it needs no database',
          });
        } else {
          const empty = sent.length === 0;
          tests.push({
            name: 'test_f_nothing_sent',
            body: ['self.assertEqual(sent, [])'],
            outcome: empty ? 'pass' : 'fail',
            why: empty
              ? 'no callback has run, so `sent` is still empty'
              : '`sent` is a module-level list: the rollback does not undo the append from `test_d_captured`',
          });
        }
      }
      return {
        code: dbProgram(`${RUN}

from django.db import connection, models, transaction
from django.test import ${simple ? 'SimpleTestCase' : 'TestCase'}

sent = []

class Order(models.Model):
    email = models.CharField(max_length=50)

    class Meta:
        app_label = "shop"

with connection.schema_editor() as editor:
    editor.create_model(Order)

def place_order(email):
    order = Order.objects.create(email=email)
    transaction.on_commit(lambda: sent.append(email))
    return order

class OrderTests(${simple ? 'SimpleTestCase' : 'TestCase'}):
${testMethods(tests)}

run(OrderTests)`),
        output: counts(tests),
        why: `Tests run in alphabetical order. ${testWhy(tests)}`,
        interesting:
          tests.some((x) => x.outcome !== 'pass') && tests.some((x) => x.outcome === 'pass'),
      };
    },
  }),
  ...generatedOutputs({
    family: 'dj-test-client-advanced',
    difficulty: 3,
    language: 'python',
    hints: [
      '`assertRedirects` checks the status (302 by default) and that the target page loads with 200.',
      'The default test client re-raises exceptions from the view.',
    ],
    count: 7,
    exclude: ['3 1 0', '2 0 1'],
    params: (r) => {
      const pool: PoolTest[] = [
        {
          name: 'test_redirect',
          body: ['self.assertRedirects(self.client.get("/old/"), "/new/")'],
          outcome: 'pass',
          why: '`/old/` answers 302 to `/new/`, which loads',
        },
        {
          name: 'test_wrong_target',
          body: ['self.assertRedirects(self.client.get("/old/"), "/home/")'],
          outcome: 'fail',
          why: 'the redirect goes to `/new/`, not `/home/`',
        },
        {
          name: 'test_permanent_default',
          body: ['self.assertRedirects(self.client.get("/moved/"), "/new/")'],
          outcome: 'fail',
          why: '`redirect(..., permanent=True)` answers 301, and `assertRedirects` expects 302 by default',
        },
        {
          name: 'test_permanent_301',
          body: ['self.assertRedirects(self.client.get("/moved/"), "/new/", status_code=301)'],
          outcome: 'pass',
          why: 'it expects the 301 the view sends',
        },
        {
          name: 'test_broken_target',
          body: ['self.assertRedirects(self.client.get("/gone/"), "/missing/")'],
          outcome: 'fail',
          why: 'the target `/missing/` answers 404, and `assertRedirects` requires it to load with 200',
        },
        {
          name: 'test_no_fetch',
          body: [
            'self.assertRedirects(self.client.get("/gone/"), "/missing/", fetch_redirect_response=False)',
          ],
          outcome: 'pass',
          why: '`fetch_redirect_response=False` skips loading the target',
        },
        {
          name: 'test_chain',
          body: [
            'response = self.client.get("/hop/", follow=True)',
            'self.assertEqual(response.redirect_chain, [("/old/", 302), ("/new/", 302)])',
          ],
          outcome: 'pass',
          why: '`follow=True` records both hops',
        },
        {
          name: 'test_hop_status',
          body: ['self.assertEqual(self.client.get("/hop/").status_code, 200)'],
          outcome: 'fail',
          why: 'without `follow=True` the client does not follow the redirect: 302',
        },
        {
          name: 'test_hop_target',
          body: ['self.assertRedirects(self.client.get("/hop/"), "/new/")'],
          outcome: 'fail',
          why: '`/hop/` redirects to `/old/`; only following the chain reaches `/new/`',
        },
        {
          name: 'test_followed_page',
          body: ['self.assertContains(self.client.get("/hop/", follow=True), "new home")'],
          outcome: 'pass',
          why: 'the followed response is the final page',
        },
        {
          name: 'test_broken',
          body: ['self.assertEqual(self.client.get("/broken/").status_code, 500)'],
          outcome: 'error',
          why: 'the default client re-raises the view’s `ValueError` before any assertion runs',
        },
        {
          name: 'test_broken_lenient',
          body: [
            'client = Client(raise_request_exception=False)',
            'self.assertEqual(client.get("/broken/").status_code, 500)',
          ],
          outcome: 'pass',
          why: 'with `raise_request_exception=False` the client returns the 500 response',
        },
      ];
      const tests = pickTests(r, pool, r.int(3, 4));
      return tests ? { tests } : undefined;
    },
    render: ({ tests }) => ({
      code: djangoProgram(
        `${RUN}

from django.http import HttpResponse
from django.shortcuts import redirect
from django.test import Client, SimpleTestCase
from django.urls import path

def old(request):
    return redirect("/new/")

def moved(request):
    return redirect("/new/", permanent=True)

def new(request):
    return HttpResponse("new home")

def gone(request):
    return redirect("/missing/")

def hop(request):
    return redirect("/old/")

def broken(request):
    raise ValueError("bug")

urlpatterns = [
    path("old/", old),
    path("moved/", moved),
    path("new/", new),
    path("gone/", gone),
    path("hop/", hop),
    path("broken/", broken),
]

class RedirectTests(SimpleTestCase):
${testMethods(tests)}

run(RedirectTests)`,
        { urls: true },
      ),
      output: counts(tests),
      why: testWhy(tests),
    }),
  }),
  ...generatedOutputs({
    family: 'dj-test-integrity-in-test',
    difficulty: 5,
    language: 'python',
    hints: [
      '`TestCase` wraps each test in a transaction; after a database error, further queries fail unless the error was inside its own `atomic()` block.',
      '`assertRaises` catches the exception but creates no savepoint.',
    ],
    count: 6,
    exclude: ['2 0 1', '3 0 1'],
    params: (r) => {
      const pool: PoolTest[] = [
        {
          name: 'test_try_except_then_query',
          body: [
            'Tag.objects.create(slug="a")',
            'try:',
            '    Tag.objects.create(slug="a")',
            'except IntegrityError:',
            '    pass',
            'self.assertEqual(Tag.objects.count(), 1)',
          ],
          outcome: 'error',
          why: 'the caught `IntegrityError` leaves the transaction broken, so the count query raises `TransactionManagementError`',
        },
        {
          name: 'test_assert_raises_then_query',
          body: [
            'Tag.objects.create(slug="b")',
            'with self.assertRaises(IntegrityError):',
            '    Tag.objects.create(slug="b")',
            'self.assertEqual(Tag.objects.count(), 1)',
          ],
          outcome: 'error',
          why: '`assertRaises` creates no savepoint, so the next query raises `TransactionManagementError`',
        },
        {
          name: 'test_assert_raises_last',
          body: [
            'Tag.objects.create(slug="c")',
            'with self.assertRaises(IntegrityError):',
            '    Tag.objects.create(slug="c")',
          ],
          outcome: 'pass',
          why: 'no query runs after the failure, and the broken transaction is rolled back at the end',
        },
        {
          name: 'test_savepoint',
          body: [
            'Tag.objects.create(slug="d")',
            'with self.assertRaises(IntegrityError):',
            '    with transaction.atomic():',
            '        Tag.objects.create(slug="d")',
            'self.assertEqual(Tag.objects.count(), 1)',
          ],
          outcome: 'pass',
          why: 'the inner `atomic()` is a savepoint, rolled back on its own, so the count works',
        },
        {
          name: 'test_savepoint_wrong_count',
          body: [
            'Tag.objects.create(slug="e")',
            'with self.assertRaises(IntegrityError):',
            '    with transaction.atomic():',
            '        Tag.objects.create(slug="e")',
            'self.assertEqual(Tag.objects.count(), 2)',
          ],
          outcome: 'fail',
          why: 'the savepoint keeps the transaction usable, but the duplicate was never inserted: the count is 1, not 2',
        },
        {
          name: 'test_get_or_create',
          body: [
            'Tag.objects.get_or_create(slug="f")',
            'Tag.objects.get_or_create(slug="f")',
            'self.assertEqual(Tag.objects.count(), 1)',
          ],
          outcome: 'pass',
          why: 'the second `get_or_create()` finds the row, so there is no violation at all',
        },
        {
          name: 'test_try_except_last',
          body: [
            'Tag.objects.create(slug="g")',
            'try:',
            '    Tag.objects.create(slug="g")',
            'except IntegrityError:',
            '    pass',
          ],
          outcome: 'pass',
          why: 'the error is caught and no query follows',
        },
      ];
      const tests = pickTests(r, pool, r.int(3, 4));
      return tests ? { tests } : undefined;
    },
    render: ({ tests }) => ({
      code: dbProgram(`${RUN}

from django.db import IntegrityError, connection, models, transaction
from django.test import TestCase

class Tag(models.Model):
    slug = models.CharField(max_length=30, unique=True)

    class Meta:
        app_label = "shop"

with connection.schema_editor() as editor:
    editor.create_model(Tag)

class TagTests(TestCase):
${testMethods(tests)}

run(TagTests)`),
      output: counts(tests),
      why: `Each test runs inside the transaction \`TestCase\` opens for it. ${testWhy(tests)}`,
    }),
  }),
];
