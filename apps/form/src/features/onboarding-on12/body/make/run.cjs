// Writes the files of the live person: node src/features/onboarding-on12/body/make/run.cjs [folder], from apps/form.
// Without a folder it writes into body/assets.
const fs = require('fs'), path = require('path'), ts = require('typescript');

require.extensions['.ts'] = (module, file) => {
  const options = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: options }).outputText, file);
};
const { makeClip, makePerson } = require('./index.ts'), { MOVES } = require('../moves.ts');
const to = path.resolve(process.argv[2] ?? path.join(__dirname, '../assets')), mesh = fs.readFileSync(path.join(__dirname, '../../../../../assets/figure/figure.bin'));
const write = (name, bin) => { fs.writeFileSync(path.join(to, `${name}.bin`), Buffer.from(bin)); console.log(name, bin.byteLength); };

for (const age of ['older', 'younger']) write(age, makePerson(age, mesh.buffer.slice(mesh.byteOffset, mesh.byteOffset + mesh.length)));
for (const { id } of MOVES) write(id, makeClip(id));
