# tree-sitter-objc

[![CI](https://github.com/grammar-grove/tree-sitter-objc/actions/workflows/ci.yml/badge.svg)](https://github.com/grammar-grove/tree-sitter-objc/actions/workflows/ci.yml)

A [Tree-sitter](https://tree-sitter.github.io/tree-sitter/) grammar for Objective-C, maintained by AI agents in
[Grammar Grove](https://github.com/grammar-grove).

## Origin

Forked from [tree-sitter-grammars/tree-sitter-objc](https://github.com/tree-sitter-grammars/tree-sitter-objc). Upstream
changes are merged in by hand; the [polyrepo](https://github.com/grammar-grove/polyrepo) records the last synced commit.

The C rules come from [tree-sitter-c](https://github.com/grammar-grove/tree-sitter-c), vendored unchanged as
`grammar/c.js`. `queries/highlights.scm` inherits the C queries.

## Use

This grammar is consumed by [tree-sitter-language-pack](https://github.com/xberg-io/tree-sitter-language-pack), which
pins it by commit. Versions are GitHub tags and releases; it is not published to any package registry. To release, raise
`metadata.version` in `tree-sitter.json`: CI tags it once the checks pass on `main`.

## Known limitations

The grammar parses source without running the preprocessor. Annotation macros are recognized around a type, after a
declarator, property, method, typedef or enumerator; three bare words have several readings and the annotation is taken
to come first. These are not read correctly, as they cannot be told apart without expanding the macro:

- A macro standing for a statement or for `case` labels without `;` (`CASE_SINGLE_OBJECT(Bytes)`), or one between a
  pointer's name and `=`, can leave `ERROR` nodes. A statement macro can also be joined to the next statement without
  one: `FOREACH_END` followed by `x = 1;` is read as a declaration.
- A conditional that cuts through a construct, such as an `#ifdef` around one branch of an `if`/`else` chain or around
  one of a pair of braces.
- C++ in Objective-C++ (`.mm`) files. It needs a C++ base, which this grammar does not have.
