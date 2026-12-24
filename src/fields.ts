export type FieldType = new (raw: string) => unknown;

export interface FieldLeaf {
  readonly key: string;
  readonly type?: FieldType;
}

export interface FieldConfig {
  readonly [key: string]: string | FieldLeaf | FieldConfig;
}

export interface FieldSpec {
  path: string[];
  key: string;
  type: FieldType | undefined;
}

export interface GitLogFields {
  readonly commit: {
    readonly long: "H";
    readonly short: "h";
  };
  readonly tree: {
    readonly long: "T";
    readonly short: "t";
  };
  readonly author: {
    readonly name: "an";
    readonly email: "ae";
    readonly date: {
      readonly key: "ai";
      readonly type: DateConstructor;
    };
  };
  readonly committer: {
    readonly name: "cn";
    readonly email: "ce";
    readonly date: {
      readonly key: "ci";
      readonly type: DateConstructor;
    };
  };
  readonly subject: "s";
  readonly body: "b";
}

export const config: GitLogFields & FieldConfig = {
  commit: {
    long: "H",
    short: "h",
  },
  tree: {
    long: "T",
    short: "t",
  },
  author: {
    name: "an",
    email: "ae",
    date: {
      key: "ai",
      type: Date,
    },
  },
  committer: {
    name: "cn",
    email: "ce",
    date: {
      key: "ci",
      type: Date,
    },
  },
  subject: "s",
  body: "b",
};

function isFieldLeaf(
  value: string | FieldLeaf | FieldConfig,
): value is FieldLeaf {
  return typeof value === "object" && typeof value.key === "string";
}

export function map(
  obj: FieldConfig = config,
  path: string[] = [],
  out: FieldSpec[] = [],
): FieldSpec[] {
  for (const [key, value] of Object.entries(obj)) {
    const nextPath = [...path, key];

    if (typeof value === "string") {
      out.push({ path: nextPath, key: value, type: undefined });
    } else if (isFieldLeaf(value)) {
      out.push({ path: nextPath, key: value.key, type: value.type });
    } else {
      map(value, nextPath, out);
    }
  }
  return out;
}
