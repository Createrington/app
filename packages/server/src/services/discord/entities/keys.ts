import { ConflictError } from "@/errors";

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

export function toCamelCase(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s-&]/g, "")
    .replace(/&/g, " and ")
    .replace(/[-_\s]+/g, " ")
    .trim()
    .split(" ")
    .map((word, index) =>
      index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join("");
}

export function cleanChannelName(name: string, categoryKey: string): string {
  if (categoryKey === "serverStats") {
    return name.split(":")[0].replace(/\d+/g, "").trim();
  }
  return name;
}

export interface NamedEntity {
  id: string;
  name: string;
}

export function keyEntities(
  section: string,
  entities: Iterable<NamedEntity>,
  keyOf: (name: string) => string = toCamelCase,
): Record<string, string> {
  const keyed: Record<string, string> = {};
  const owners = new Map<string, NamedEntity>();
  for (const entity of entities) {
    const key = keyOf(entity.name);
    if (!IDENTIFIER.test(key)) {
      throw new ConflictError(
        `${section} "${entity.name}" (${entity.id}) gives the key "${key}", which is not a valid identifier. Rename it in Discord.`,
      );
    }
    const owner = owners.get(key);
    if (owner) {
      throw new ConflictError(
        `${section} "${entity.name}" (${entity.id}) and "${owner.name}" (${owner.id}) both give the key "${key}". Rename one of them in Discord.`,
      );
    }
    owners.set(key, entity);
    keyed[key] = entity.id;
  }
  return keyed;
}
