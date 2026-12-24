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

The grammar parses source without running the preprocessor, so a macro it does not know by name can leave `ERROR`
nodes, for example `NS_TYPED_EXTENSIBLE_ENUM` or `API_DEPRECATED_WITH_REPLACEMENT`. C++ in Objective-C++ (`.mm`) files is
not parsed.
