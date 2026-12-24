import * as fieldsModule from "./fields.js";
import { parseStream } from "./parse.js";

const fields = fieldsModule.config;

export function parse(config, options) {
  return parseStream(config, options);
}

export { fields };
export default { parse, fields };
