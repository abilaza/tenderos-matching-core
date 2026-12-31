# TenderOS Matching Core

An independent, MIT-licensed reference implementation for **deterministic, evidence-aware technical specification matching**. It helps procurement tooling compare explicit product requirements against structured facts without confusing an AI suggestion with a verified match.

This is the first public release (v0.1.0), maintained by Azamat Abilkarim. It is a standalone implementation inspired by the general requirements of the TenderOS project, not a publication or fork of its private production code. All examples are fictional. It is not installed in, connected to, or used as evidence of deployment in any production TenderOS system.

## Why this exists

A product may look suitable while a mandatory technical parameter is absent, has a different unit, or is supported only by an unverified seller claim. A useful matching result should point back to each requirement, explain which facts support it, and identify missing evidence or contradictions.

This package implements that comparison stage, with no remote requests or external runtime dependencies. It can be used with manually extracted facts, document-processing systems, or LLM-based extraction pipelines.

## Quick start

Requires Node.js 20 or newer. Clone this repository and run:

```sh
npm test
npm run demo
```

No dependency install is needed for the demo. To integrate from a local checkout, use `npm install /path/to/tenderos-matching-core` in a separate consumer project. The package exports an ESM interface and TypeScript definitions.

```js
import { matchSpecification } from 'tenderos-matching-core';

const report = matchSpecification({
  requirements: [
    {
      id: 'r1', key: 'pressure', kind: 'number',
      op: 'min', value: 4, unit: 'bar'
    }
  ],
  facts: [
    {
      id: 'f1', key: 'pressure', value: 450, unit: 'kPa',
      evidence: [{
        source: 'Fictional example datasheet',
        locator: 'p. 2, performance table',
        status: 'verified'
      }]
    }
  ]
});
console.log(report.decision); // match
```

The CLI accepts a JSON document, emits a JSON report and returns exit code 1 for invalid input:

```sh
node bin/match.js examples/pump.json
```

The example returns `review` because a mandatory safety feature is supported only by an unverified claim. An optional motor-power mismatch is also visible, but does not veto the required checks.

## Input contract

Each requirement has a unique `id`, a canonical `key`, a `kind`, an operator, and an optional `required` flag (true by default). At least one mandatory requirement is required.

| Kind | Operator | Expected fields |
|---|---|---|
| number | eq | value, unit, optional absolute tolerance |
| number | min | value, unit (inclusive minimum) |
| number | max | value, unit (inclusive maximum) |
| number | range | min, max, unit (inclusive) |
| text | oneOf | explicit list of acceptable strings |
| boolean | eq | true or false |

Facts have a unique ID, key, value, unit for numeric values, and an evidence array. Evidence entries specify a source, locator (e.g. page/table), optional excerpt, and a caller-assigned status of `verified` or `unverified`. The package deliberately does **not** claim to verify source authenticity, extract PDF fields, or validate an assertion against the quoted text. The integration is responsible for verification.

Keys and text values receive Unicode NFKC, lowercase and whitespace normalization only. There is no fuzzy or semantic synonym acceptance: supply acceptable textual alternatives explicitly. Units use an explicit, case-sensitive allowlist: lengths, mass, pressure, power, voltage, current, frequency, flow, temperature, ratio and count. Incompatible or unsupported fact units yield an unresolved result; unsupported requirement units are input errors. Numeric equality uses an explicit absolute tolerance if provided; tiny floating-point rounding compensation is not a general engineering tolerance.

## Conservative decisions

| Requirement status | Meaning |
|---|---|
| match | Comparable verified facts satisfy the requirement |
| mismatch | Comparable verified facts fail it |
| unknown | Missing/unverified facts or verified facts that cannot be compared |
| conflict | Verified comparable facts disagree about compliance |

Unverified claims never trigger a pass or confirmed mismatch. If verified comparable facts produce opposing verdicts, the requirement is marked as a conflict. A verified fact with an incompatible type/unit prevents a silent pass. Results retain the evidence locators, normalized values and reasons for each evaluated fact. Optional requirements are included in the report.

Overall decision:
- `reject`: at least one mandatory confirmed mismatch;
- `review`: no mandatory mismatch, but some mandatory unknown or conflict;
- `match`: all mandatory requirements match.

Follow-up actions identify the affected requirement: collect evidence, resolve conflicting evidence, or find an alternative. This decision is technical screening only: no bid eligibility, price, compliance certification, purchasing decisions, or official tender outcomes are determined here. Human review remains necessary.

## Roadmap

- Add more validated dimensional units and compound quantities.
- Support structured alternative requirement groups without silently accepting unsupported conditions.
- Provide adapters for verified document extraction and local model pipelines without bundling any credentials or private data.
- Grow a public corpus of clearly licensed, synthetic specification examples and regression cases.

Contributions are welcome: reproducible false positives, evidence-handling cases, unit errors and clear documentation improvements are particularly useful.

## Русское описание

Открытый модуль для построчной проверки структурированного ТЗ. Преобразует поддерживаемые единицы измерения, различает подтверждённое соответствие, несоответствие, отсутствие доказательств и противоречие. Не извлекает требования из PDF самостоятельно и не проверяет подлинность источников. Коммерческая система TenderOS остаётся закрытой; этот пакет полностью самостоятельный.

## License

MIT. See [LICENSE](LICENSE).
