// Still: each part of the page brings its own motion. One part failing never stops another.
const parts = ['./still-breath.mjs', './still-line.mjs', './still-session.mjs', './still-body.mjs', './still-reading.mjs'];
for (const part of parts) import(part).then(module => module.start()).catch(() => {});
