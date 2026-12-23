import Prism from "prismjs";

// The guides ship already colored. Left alone, Prism would color them again on
// load and erase the languages it has no grammar for here, such as bash.
Prism.manual = true;

// Prism marks CSS properties but leaves simple values uncolored by default.
Prism.languages.insertBefore("css", "punctuation", {
  value: { pattern: /(:\s*)[^;{}\n]+(?=\s*[;}])/, lookbehind: true },
});

export default Prism;
