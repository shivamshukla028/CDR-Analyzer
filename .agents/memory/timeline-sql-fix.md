---
name: Timeline SQL fix
description: PostgreSQL rejects parameterized values for date_trunc() granularity and to_char() format strings in Drizzle ORM
---

PostgreSQL won't accept `$1` placeholders for function arguments that expect string literals, including `date_trunc(granularity, col)` and `to_char(expr, format)`.

**Rule:** When using Drizzle's `sql` tag with date_trunc or to_char, wrap the literal strings with `sql.raw()` instead of passing them as interpolated values.

```typescript
// BAD — PG rejects $1 as granularity:
sql`date_trunc(${trunc}, timestamp)`

// GOOD — use sql.raw for string literals:
const truncLiteral = sql.raw(trunc);
sql`date_trunc('${truncLiteral}', "timestamp")`
```

**Why:** Drizzle interpolates JS values as `$N` query parameters, but PG's date_trunc/to_char require compile-time string literals, not runtime parameters.

**How to apply:** Any time you build a timeline/bucketing query in Drizzle that passes a granularity string (hour/day/week/month) or a date format string to a SQL function.
