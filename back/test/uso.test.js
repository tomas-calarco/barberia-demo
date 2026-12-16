import assert from "node:assert/strict";
import { test } from "node:test";

process.env.SESSION_SECRET ||= "x".repeat(32);
process.env.DATABASE_URL ||= "postgresql://nadie@localhost/nada";
process.env.FRONT_URL ||= "http://localhost";
const { redDe } = await import("../src/bot/uso.js");

test("reconoce la conexión del visitante", () => {
  assert.equal(redDe("200.1.2.3"), "200.1.2.3");
  assert.equal(redDe("::ffff:200.1.2.3"), "200.1.2.3");
  // misma casa, otra dirección IPv6
  assert.equal(redDe("2800:810:4a1:22::1"), redDe("2800:0810:04a1:0022:aaaa:bbbb:cccc:dddd"));
  assert.notEqual(redDe("2800:810:4a1:22::1"), redDe("2800:810:4a1:23::1"));
  assert.equal(redDe("::1"), "0:0:0:0");
});
