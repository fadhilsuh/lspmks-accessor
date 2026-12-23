/** Pre-select the file column whose heading equals each field, ignoring case and spaces. */
export function guessMapping(fields: string[], headers: string[]): Record<string, string> {
  const normal = (value: string) => value.toLowerCase().replace(/[\s-]+/g, "_");
  return Object.fromEntries(
    fields.map((field) => [field, headers.find((h) => normal(h) === field) ?? ""]),
  );
}
