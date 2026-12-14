// Logger minimal : une ligne JSON par évènement, silencieux pendant les tests.
const silent = process.env.NODE_ENV === "test";

function write(level, message, meta = {}) {
  if (silent && level !== "error") {
    return;
  }

  if (silent && process.env.LOG_ERRORS_IN_TESTS !== "1") {
    return;
  }

  const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...meta });

  if (level === "error") {
    console.error(line);
  } else {
    console.log(line);
  }
}

module.exports = {
  info: (message, meta) => write("info", message, meta),
  warn: (message, meta) => write("warn", message, meta),
  error: (message, meta) => write("error", message, meta)
};
