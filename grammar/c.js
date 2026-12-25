// Vendored from https://github.com/grammar-grove/tree-sitter-c (grammar.js) ~keep
// at 03ad72b13d531ac7c9c9bea9ef2afc99d571608e by grammar-grove's grammars:sync. Do not edit: change grammar.js. ~keep
// Copyright (c) 2014 Max Brunsfeld ~keep
// Copyright (c) 2026 Grammar Grove contributors ~keep
// MIT license, see ../LICENSE. ~keep

/**
 * @file C grammar for tree-sitter
 * @author Max Brunsfeld <maxbrunsfeld@gmail.com>
 * @author Amaan Qureshi <amaanq12@gmail.com>
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
  PAREN_DECLARATOR: -10,
  ASSIGNMENT: -2,
  CONDITIONAL: -1,
  DEFAULT: 0,
  LOGICAL_OR: 1,
  LOGICAL_AND: 2,
  INCLUSIVE_OR: 3,
  EXCLUSIVE_OR: 4,
  BITWISE_AND: 5,
  EQUAL: 6,
  RELATIONAL: 7,
  OFFSETOF: 8,
  SHIFT: 9,
  ADD: 10,
  MULTIPLY: 11,
  CAST: 12,
  SIZEOF: 13,
  UNARY: 14,
  CALL: 15,
  FIELD: 16,
  SUBSCRIPT: 17,
};

const cGrammar = grammar({
  name: "c",

  conflicts: ($) => [
    [$._declaration_modifiers, $._empty_declaration],
    [$.declaration, $.storage_class_specifier],
    [$.sized_type_specifier, $.enum_specifier],
    [$.type_specifier, $._declarator],
    [$.type_specifier, $._declarator, $.macro_type_specifier],
    [$.type_specifier, $.expression],
    [$.type_specifier, $.expression, $.macro_type_specifier],
    [$.type_specifier, $.macro_type_specifier],
    [$.type_specifier, $.sized_type_specifier],
    [$.sized_type_specifier],
    [$.attributed_statement],
    [$._declaration_modifiers, $.attributed_statement],
    [$.enum_specifier],
    [$._inner_macro_modifier, $._field_declarator],
    [$._inner_macro_modifier, $._declarator],
    [$.pointer_declarator, $.abstract_pointer_declarator],
    [$._old_style_pointer_declarator, $.pointer_declarator],
    [$._declaration_specifiers],
    [$._macro_modifier, $._declarator, $.type_specifier],
    [$._macro_modifier, $.sized_type_specifier],
    [$._macro_modifier, $.type_specifier],
    [$.expression, $._argument_type_descriptor],
    [$.type_specifier, $._old_style_parameter_list],
    [$.parameter_list, $._old_style_parameter_list],
    [$.function_declarator, $._function_declaration_declarator],
    [$._block_item, $.statement],
    [$._top_level_item, $._top_level_statement],
    [$.type_specifier, $._top_level_expression_statement],
    [$.type_qualifier, $.extension_expression],
    [$.preproc_ifdef_in_enumerator_list, $.preproc_ifdef_in_enumerator_list_no_comma],
    [$.preproc_else_in_enumerator_list, $.preproc_else_in_enumerator_list_no_comma],
  ],

  extras: ($) => [/\s|\\\r?\n/, $.comment],

  inline: ($) => [
    $._type_identifier,
    $._field_identifier,
    $._statement_identifier,
    $._non_case_statement,
    $._assignment_left_expression,
    $._expression_not_binary,
  ],

  supertypes: ($) => [
    $.expression,
    $.statement,
    $.type_specifier,
    $._declarator,
    $._field_declarator,
    $._type_declarator,
    $._abstract_declarator,
  ],

  word: ($) => $.identifier,

  rules: {
    translation_unit: ($) => repeat($._top_level_item),

    // Top level items are block items with the exception of the expression statement
    _top_level_item: ($) =>
      choice(
        $.function_definition,
        alias($._old_style_function_definition, $.function_definition),
        $.linkage_specification,
        $.declaration,
        $._top_level_statement,
        $.attributed_statement,
        $.type_definition,
        $._empty_declaration,
        $.preproc_if,
        $.preproc_ifdef,
        $.preproc_include,
        $.preproc_def,
        $.preproc_function_def,
        $.preproc_call,
        $.pragma_operator,
        $.preproc_cplusplus_guard,
      ),

    _block_item: ($) =>
      choice(
        $.function_definition,
        alias($._old_style_function_definition, $.function_definition),
        $.linkage_specification,
        $.declaration,
        $.statement,
        $.attributed_statement,
        $.type_definition,
        $._empty_declaration,
        $.preproc_if,
        $.preproc_ifdef,
        $.preproc_include,
        $.preproc_def,
        $.preproc_function_def,
        $.preproc_call,
        $.pragma_operator,
        $.preproc_cplusplus_guard,
      ),

    // Preprocesser

    preproc_include: ($) =>
      seq(
        preprocessor("include"),
        field(
          "path",
          choice(
            $.string_literal,
            $.system_lib_string,
            $.identifier,
            alias($.preproc_call_expression, $.call_expression),
          ),
        ),
        token.immediate(/\r?\n/),
      ),

    preproc_def: ($) =>
      seq(
        preprocessor("define"),
        field("name", $.identifier),
        optional($._preproc_gap),
        field("value", optional($.preproc_arg)),
        token.immediate(/\r?\n/),
      ),

    preproc_function_def: ($) =>
      seq(
        preprocessor("define"),
        field("name", $.identifier),
        field("parameters", $.preproc_params),
        optional($._preproc_gap),
        field("value", optional($.preproc_arg)),
        token.immediate(/\r?\n/),
      ),

    // The blank before a directive's argument is its own token: left to `extras`, an empty
    // argument followed by blanks would swallow the next line, and folded into the newline
    // token it would become part of `preproc_arg`.
    _preproc_gap: (_) => token.immediate(/[ \t]+/),

    // `args...` is the GNU spelling of a named variable argument list
    preproc_params: ($) =>
      seq(token.immediate("("), commaSep(choice($.identifier, seq($.identifier, "..."), "...")), ")"),

    // The halves of a `#ifdef __cplusplus` / `extern "C" {` / `#endif` wrapper. Its braces are
    // split across two conditionals, so each half is one token.
    preproc_cplusplus_guard: (_) => {
      const gap = /([ \t\r\n]|\/\/[^\n]*\n|\/\*([^*]|\*+[^*/])*\*+\/)*/;
      const condition = /#[ \t]*(ifdef[ \t]+__cplusplus|if[ \t]+defined[ \t]*\(?[ \t]*__cplusplus[ \t]*\)?)/;
      const body = choice(seq("extern", gap, '"C"', gap, "{"), "}");
      return token(seq(condition, gap, body, gap, /#[ \t]*endif/));
    },

    preproc_call: ($) =>
      seq(
        field("directive", $.preproc_directive),
        optional($._preproc_gap),
        field("argument", optional($.preproc_arg)),
        token.immediate(/\r?\n/),
      ),

    ...preprocIf("", ($) => $._block_item),
    ...preprocIf("_in_field_declaration_list", ($) => $._field_declaration_list_item),
    ...preprocIf("_in_enumerator_list", ($) =>
      choice(
        seq($.enumerator, ","),
        $.preproc_call,
        alias($.preproc_if_in_enumerator_list, $.preproc_if),
        alias($.preproc_ifdef_in_enumerator_list, $.preproc_ifdef),
      ),
    ),
    ...preprocIf(
      "_in_enumerator_list_no_comma",
      ($) =>
        choice(
          $.enumerator,
          seq($.enumerator, ","),
          $.preproc_call,
          alias($.preproc_if_in_enumerator_list, $.preproc_if),
          alias($.preproc_ifdef_in_enumerator_list, $.preproc_ifdef),
          alias($.preproc_if_in_enumerator_list_no_comma, $.preproc_if),
          alias($.preproc_ifdef_in_enumerator_list_no_comma, $.preproc_ifdef),
        ),
      -1,
    ),

    // C99 `_Pragma("…")`, the operator form of #pragma
    pragma_operator: ($) => seq("_Pragma", "(", $.string_literal, ")"),

    // A string hides a comment opener, and a block comment belongs to the body only when more of
    // the body follows it. An unpaired quote can only end the argument.
    preproc_arg: (_) => {
      const string = /"([^"\\\n]|\\(.|\r?\n))*"/;
      const char = /'([^'\\\n]|\\(.|\r?\n))*'/;
      const other = choice(/[^"'/\n]/, /\/[^*/\n]/, /\\\r?\n/, string, char);
      const comment = /\/\*([^*]|\*+[^*/])*\*+\//;
      const afterComment = choice(/[^"'/ \t\r\n]/, /\/[^*/\n]/, /\\\r?\n/, string, char);
      const commented = seq(comment, repeat(seq(/[ \t]*/, comment)), /[ \t]*/, afterComment);
      const unpaired = choice(/'[^'\n]*/, /"[^"\n]*/);
      const first = choice(/[^"'/\s]/, /\/[^*/\n]/, /\\\r?\n/, string, char);
      return token(prec(-1, choice(seq(first, repeat(choice(other, commented)), optional(unpaired)), unpaired, "/")));
    },
    preproc_directive: (_) => /#[ \t]*[a-zA-Z0-9]\w*/,

    _preproc_expression: ($) =>
      choice(
        $.identifier,
        alias($.preproc_call_expression, $.call_expression),
        $.number_literal,
        $.char_literal,
        $.preproc_defined,
        alias($.preproc_unary_expression, $.unary_expression),
        alias($.preproc_binary_expression, $.binary_expression),
        alias($.preproc_parenthesized_expression, $.parenthesized_expression),
        alias($.preproc_conditional_expression, $.conditional_expression),
      ),

    preproc_conditional_expression: ($) =>
      prec.right(
        PREC.CONDITIONAL,
        seq(
          field("condition", $._preproc_expression),
          "?",
          field("consequence", $._preproc_expression),
          ":",
          field("alternative", $._preproc_expression),
        ),
      ),

    preproc_parenthesized_expression: ($) => seq("(", $._preproc_expression, ")"),

    preproc_defined: ($) =>
      choice(prec(PREC.CALL, seq("defined", "(", $.identifier, ")")), seq("defined", $.identifier)),

    preproc_unary_expression: ($) =>
      prec.left(
        PREC.UNARY,
        seq(field("operator", choice("!", "~", "-", "+")), field("argument", $._preproc_expression)),
      ),

    preproc_call_expression: ($) =>
      prec(
        PREC.CALL,
        seq(field("function", $.identifier), field("arguments", alias($.preproc_argument_list, $.argument_list))),
      ),

    preproc_argument_list: ($) =>
      seq("(", commaSep(choice($._preproc_expression, $.string_literal, $.system_lib_string)), ")"),

    preproc_binary_expression: ($) => {
      const table = [
        ["+", PREC.ADD],
        ["-", PREC.ADD],
        ["*", PREC.MULTIPLY],
        ["/", PREC.MULTIPLY],
        ["%", PREC.MULTIPLY],
        ["||", PREC.LOGICAL_OR],
        ["&&", PREC.LOGICAL_AND],
        ["|", PREC.INCLUSIVE_OR],
        ["^", PREC.EXCLUSIVE_OR],
        ["&", PREC.BITWISE_AND],
        ["==", PREC.EQUAL],
        ["!=", PREC.EQUAL],
        [">", PREC.RELATIONAL],
        [">=", PREC.RELATIONAL],
        ["<=", PREC.RELATIONAL],
        ["<", PREC.RELATIONAL],
        ["<<", PREC.SHIFT],
        [">>", PREC.SHIFT],
      ];

      return choice(
        ...table.map(([operator, precedence]) => {
          return prec.left(
            precedence,
            seq(
              field("left", $._preproc_expression),
              // @ts-ignore
              field("operator", operator),
              field("right", $._preproc_expression),
            ),
          );
        }),
      );
    },

    // Main Grammar

    function_definition: ($) =>
      seq(
        optional($.ms_call_modifier),
        $._declaration_specifiers,
        optional($.ms_call_modifier),
        field("declarator", $._declarator),
        field("body", $.compound_statement),
      ),

    _old_style_function_definition: ($) =>
      seq(
        optional($.ms_call_modifier),
        $._declaration_specifiers,
        field("declarator", $._old_style_declarator),
        repeat1($.declaration),
        field("body", $.compound_statement),
      ),

    _old_style_declarator: ($) =>
      choice(
        alias($._old_style_function_declarator, $.function_declarator),
        alias($._old_style_pointer_declarator, $.pointer_declarator),
      ),
    _old_style_pointer_declarator: ($) =>
      prec.dynamic(1, seq("*", repeat($.type_qualifier), field("declarator", $._old_style_declarator))),

    declaration: ($) =>
      seq(
        choice(
          $._declaration_specifiers,
          // C23 type inference: `auto x = 1;` has a storage class and no type
          prec.dynamic(-1, alias("auto", $.storage_class_specifier)),
        ),
        commaSep1(
          field(
            "declarator",
            choice(
              seq(optional($.ms_call_modifier), $._declaration_declarator, optional($.gnu_asm_expression)),
              // `int a UNUSED;`: only after a name or an array, so that no function can end here
              seq(choice($.identifier, $.array_declarator), repeat1($._trailing_macro_modifier)),
              $.init_declarator,
            ),
          ),
        ),
        ";",
      ),

    type_definition: ($) =>
      seq(
        optional("__extension__"),
        "typedef",
        $._type_definition_type,
        $._type_definition_declarators,
        repeat($.attribute_specifier),
        ";",
      ),
    _type_definition_type: ($) =>
      seq(repeat($.type_qualifier), field("type", $.type_specifier), repeat($.type_qualifier)),
    _type_definition_declarators: ($) => commaSep1(field("declarator", $._type_declarator)),

    _declaration_modifiers: ($) =>
      choice(
        $.storage_class_specifier,
        $.type_qualifier,
        $.attribute_specifier,
        $.attribute_declaration,
        $.ms_declspec_modifier,
      ),

    _declaration_specifiers: ($) =>
      seq(
        annotated($._declaration_modifiers, $._macro_modifier),
        field("type", $.type_specifier),
        annotated($._declaration_modifiers, $._inner_macro_modifier),
      ),

    // A macro that annotates a declaration (`__init`, `__user`, `API_EXPORT`). Without the
    // preprocessor it is only known to be one when the name cannot be the type or the declarator.
    _macro_modifier: ($) => prec.dynamic(-20, alias($.identifier, $.macro_modifier)),
    // Three bare words are ambiguous without the preprocessor, so the readings are ranked: `M T x;` (annotation before
    // the type) over `T x M;` (after the declarator) over `T M x;` (between them). `int x M;` has only the last two.
    _inner_macro_modifier: ($) => prec.dynamic(-25, alias($.identifier, $.macro_modifier)),
    _trailing_macro_modifier: ($) => prec.dynamic(-22, alias($.identifier, $.macro_modifier)),

    linkage_specification: ($) =>
      seq(
        "extern",
        field("value", $.string_literal),
        field("body", choice($.function_definition, $.declaration, $.declaration_list)),
      ),

    attribute_specifier: ($) => seq(choice("__attribute__", "__attribute"), "(", $.argument_list, ")"),

    attribute: ($) =>
      seq(optional(seq(field("prefix", $.identifier), "::")), field("name", $.identifier), optional($.argument_list)),

    attribute_declaration: ($) => seq("[[", commaSep1($.attribute), "]]"),

    ms_declspec_modifier: ($) => seq("__declspec", "(", $.identifier, optional($.argument_list), ")"),

    ms_based_modifier: ($) => seq("__based", $.argument_list),

    ms_call_modifier: (_) => choice("__cdecl", "__clrcall", "__stdcall", "__fastcall", "__thiscall", "__vectorcall"),

    ms_restrict_modifier: (_) => "__restrict",

    ms_unsigned_ptr_modifier: (_) => "__uptr",

    ms_signed_ptr_modifier: (_) => "__sptr",

    ms_unaligned_ptr_modifier: (_) => choice("_unaligned", "__unaligned"),

    ms_pointer_modifier: ($) =>
      choice(
        "__ptr32",
        "__ptr64",
        $.ms_unaligned_ptr_modifier,
        $.ms_restrict_modifier,
        $.ms_unsigned_ptr_modifier,
        $.ms_signed_ptr_modifier,
      ),

    declaration_list: ($) => seq("{", repeat($._block_item), "}"),

    _declarator: ($) =>
      choice(
        $.attributed_declarator,
        $.pointer_declarator,
        $.function_declarator,
        $.array_declarator,
        $.parenthesized_declarator,
        $.identifier,
      ),

    _declaration_declarator: ($) =>
      choice(
        $.attributed_declarator,
        $.pointer_declarator,
        alias($._function_declaration_declarator, $.function_declarator),
        $.array_declarator,
        $.parenthesized_declarator,
        $.identifier,
      ),

    _field_declarator: ($) =>
      choice(
        alias($.attributed_field_declarator, $.attributed_declarator),
        alias($.pointer_field_declarator, $.pointer_declarator),
        alias($.function_field_declarator, $.function_declarator),
        alias($.array_field_declarator, $.array_declarator),
        alias($.parenthesized_field_declarator, $.parenthesized_declarator),
        $._field_identifier,
      ),

    _type_declarator: ($) =>
      choice(
        alias($.attributed_type_declarator, $.attributed_declarator),
        alias($.pointer_type_declarator, $.pointer_declarator),
        alias($.function_type_declarator, $.function_declarator),
        alias($.array_type_declarator, $.array_declarator),
        alias($.parenthesized_type_declarator, $.parenthesized_declarator),
        $._type_identifier,
        alias(choice("signed", "unsigned", "long", "short"), $.primitive_type),
        $.primitive_type,
      ),

    _abstract_declarator: ($) =>
      choice(
        $.abstract_pointer_declarator,
        $.abstract_function_declarator,
        $.abstract_array_declarator,
        $.abstract_parenthesized_declarator,
      ),

    parenthesized_declarator: ($) =>
      prec.dynamic(PREC.PAREN_DECLARATOR, seq("(", optional($.ms_call_modifier), $._declarator, ")")),
    parenthesized_field_declarator: ($) =>
      prec.dynamic(PREC.PAREN_DECLARATOR, seq("(", optional($.ms_call_modifier), $._field_declarator, ")")),
    parenthesized_type_declarator: ($) =>
      prec.dynamic(PREC.PAREN_DECLARATOR, seq("(", optional($.ms_call_modifier), $._type_declarator, ")")),
    abstract_parenthesized_declarator: ($) =>
      prec(1, seq("(", optional($.ms_call_modifier), $._abstract_declarator, ")")),

    attributed_declarator: ($) => prec.right(seq($._declarator, repeat1($.attribute_declaration))),
    attributed_field_declarator: ($) => prec.right(seq($._field_declarator, repeat1($.attribute_declaration))),
    attributed_type_declarator: ($) => prec.right(seq($._type_declarator, repeat1($.attribute_declaration))),

    pointer_declarator: ($) =>
      prec.dynamic(
        1,
        prec.right(
          seq(
            optional($.ms_based_modifier),
            "*",
            repeat($.attribute_declaration),
            repeat($.ms_pointer_modifier),
            repeat(choice($.type_qualifier, $._inner_macro_modifier)),
            field("declarator", $._declarator),
          ),
        ),
      ),
    pointer_field_declarator: ($) =>
      prec.dynamic(
        1,
        prec.right(
          seq(
            optional($.ms_based_modifier),
            "*",
            repeat($.attribute_declaration),
            repeat($.ms_pointer_modifier),
            repeat(choice($.type_qualifier, $._inner_macro_modifier)),
            field("declarator", $._field_declarator),
          ),
        ),
      ),
    pointer_type_declarator: ($) =>
      prec.dynamic(
        1,
        prec.right(
          seq(
            optional($.ms_based_modifier),
            "*",
            repeat($.attribute_declaration),
            repeat($.ms_pointer_modifier),
            repeat($.type_qualifier),
            field("declarator", $._type_declarator),
          ),
        ),
      ),
    abstract_pointer_declarator: ($) =>
      prec.dynamic(
        1,
        prec.right(
          seq(
            "*",
            repeat($.ms_pointer_modifier),
            repeat($.type_qualifier),
            field("declarator", optional($._abstract_declarator)),
          ),
        ),
      ),

    function_declarator: ($) =>
      prec.right(
        1,
        seq(
          field("declarator", $._declarator),
          field("parameters", $.parameter_list),
          optional($.gnu_asm_expression),
          repeat(choice($.attribute_specifier, $.identifier, alias($.preproc_call_expression, $.call_expression))),
        ),
      ),

    _function_declaration_declarator: ($) =>
      prec.right(
        1,
        seq(
          field("declarator", $._declarator),
          field("parameters", $.parameter_list),
          optional($.gnu_asm_expression),
          repeat($.attribute_specifier),
          // `void f(void) __noreturn;` and `void f(void) PRINTF(1, 2);`, ranked low because the same words
          // can start an old style definition.
          optional(
            choice(
              prec.dynamic(-10, alias($.identifier, $.macro_modifier)),
              prec.dynamic(-10, alias($.preproc_call_expression, $.call_expression)),
            ),
          ),
        ),
      ),

    function_field_declarator: ($) =>
      prec(1, seq(field("declarator", $._field_declarator), field("parameters", $.parameter_list))),
    function_type_declarator: ($) =>
      prec(1, seq(field("declarator", $._type_declarator), field("parameters", $.parameter_list))),
    abstract_function_declarator: ($) =>
      prec(1, seq(field("declarator", optional($._abstract_declarator)), field("parameters", $.parameter_list))),

    _old_style_function_declarator: ($) =>
      seq(
        field("declarator", $._declarator),
        field("parameters", alias($._old_style_parameter_list, $.parameter_list)),
      ),

    array_declarator: ($) =>
      prec(
        1,
        seq(
          field("declarator", $._declarator),
          "[",
          repeat(choice($.type_qualifier, "static")),
          field("size", optional(choice($.expression, "*"))),
          "]",
        ),
      ),
    array_field_declarator: ($) =>
      prec(
        1,
        seq(
          field("declarator", $._field_declarator),
          "[",
          repeat(choice($.type_qualifier, "static")),
          field("size", optional(choice($.expression, "*"))),
          "]",
        ),
      ),
    array_type_declarator: ($) =>
      prec(
        1,
        seq(
          field("declarator", $._type_declarator),
          "[",
          repeat(choice($.type_qualifier, "static")),
          field("size", optional(choice($.expression, "*"))),
          "]",
        ),
      ),
    abstract_array_declarator: ($) =>
      prec(
        1,
        seq(
          field("declarator", optional($._abstract_declarator)),
          "[",
          repeat(choice($.type_qualifier, "static")),
          field("size", optional(choice($.expression, "*"))),
          "]",
        ),
      ),

    init_declarator: ($) =>
      seq(
        field("declarator", $._declarator),
        repeat($.attribute_specifier),
        "=",
        field("value", choice($.initializer_list, $.expression)),
      ),

    compound_statement: ($) => seq("{", repeat($._block_item), "}"),

    storage_class_specifier: (_) =>
      choice(
        "extern",
        "static",
        "auto",
        "register",
        "inline",
        "__inline",
        "__inline__",
        "__forceinline",
        "thread_local",
        "_Thread_local",
        "__thread",
      ),

    type_qualifier: ($) =>
      choice(
        "const",
        "constexpr",
        "volatile",
        "restrict",
        "__restrict__",
        "__extension__",
        "_Atomic",
        "_Noreturn",
        "noreturn",
        "_Nonnull",
        "_Nullable",
        "_Nullable_result",
        "_Null_unspecified",
        "__const",
        "__const__",
        "__volatile",
        "__volatile__",
        $.alignas_qualifier,
      ),

    alignas_qualifier: ($) => seq(choice("alignas", "_Alignas"), "(", choice($.expression, $.type_descriptor), ")"),

    type_specifier: ($) =>
      choice(
        $.struct_specifier,
        $.union_specifier,
        $.enum_specifier,
        $.typeof_specifier,
        $.atomic_type_specifier,
        $.bit_int_specifier,
        $.macro_type_specifier,
        $.sized_type_specifier,
        $.primitive_type,
        $._type_identifier,
      ),

    // C23 typeof / typeof_unqual (and the GNU spellings), of an expression or a type
    typeof_specifier: ($) =>
      seq(
        choice("typeof", "typeof_unqual", "__typeof__", "__typeof", "__typeof_unqual__"),
        "(",
        choice($.type_descriptor, $.expression),
        ")",
      ),

    // `_Atomic(T)`; without the parentheses `_Atomic` is a qualifier
    atomic_type_specifier: ($) => seq("_Atomic", "(", field("type", $.type_descriptor), ")"),

    // C23 bit-precise integers: _BitInt(N), unsigned _BitInt(N)
    bit_int_specifier: ($) => seq("_BitInt", "(", $.expression, ")"),

    sized_type_specifier: ($) =>
      choice(
        seq(
          repeat(choice("signed", "unsigned", "long", "short", "_Complex", "_Imaginary", "__complex__")),
          field("type", optional(choice(prec.dynamic(-1, $._type_identifier), $.primitive_type, $.bit_int_specifier))),
          repeat1(choice("signed", "unsigned", "long", "short", "_Complex", "_Imaginary", "__complex__")),
        ),
        seq(
          repeat1(choice("signed", "unsigned", "long", "short", "_Complex", "_Imaginary", "__complex__")),
          repeat($.type_qualifier),
          field("type", optional(choice(prec.dynamic(-1, $._type_identifier), $.primitive_type, $.bit_int_specifier))),
          repeat(choice("signed", "unsigned", "long", "short", "_Complex", "_Imaginary", "__complex__")),
        ),
      ),

    primitive_type: (_) =>
      token(
        choice(
          "bool",
          "char",
          "int",
          "float",
          "double",
          "void",
          "size_t",
          "ssize_t",
          "wchar_t",
          "ptrdiff_t",
          "intptr_t",
          "uintptr_t",
          "charptr_t",
          "nullptr_t",
          "max_align_t",
          ...[8, 16, 32, 64].map((n) => `int${n}_t`),
          ...[8, 16, 32, 64].map((n) => `uint${n}_t`),
          ...[8, 16, 32].map((n) => `char${n}_t`),
        ),
      ),

    enum_specifier: ($) =>
      seq(
        "enum",
        repeat($.attribute_declaration),
        optional($.attribute_specifier),
        choice(
          seq(
            field("name", $._type_identifier),
            optional(
              seq(":", field("underlying_type", choice($.primitive_type, $.sized_type_specifier, $._type_identifier))),
            ),
            field("body", optional($.enumerator_list)),
          ),
          seq(
            optional(
              seq(":", field("underlying_type", choice($.primitive_type, $.sized_type_specifier, $._type_identifier))),
            ),
            field("body", $.enumerator_list),
          ),
        ),
        optional($.attribute_specifier),
      ),

    enumerator_list: ($) =>
      seq(
        "{",
        repeat(
          choice(
            seq($.enumerator, ","),
            alias($.preproc_if_in_enumerator_list, $.preproc_if),
            alias($.preproc_ifdef_in_enumerator_list, $.preproc_ifdef),
            seq($.preproc_call, ","),
            // A standalone line marker (e.g. #line) may appear between enumerators
            // without a trailing comma when an X-macro #include is expanded.
            prec(1, $.preproc_call),
          ),
        ),
        optional(
          seq(
            choice(
              $.enumerator,
              alias($.preproc_if_in_enumerator_list_no_comma, $.preproc_if),
              alias($.preproc_ifdef_in_enumerator_list_no_comma, $.preproc_ifdef),
              $.preproc_call,
            ),
          ),
        ),
        "}",
      ),

    struct_specifier: ($) =>
      prec.right(
        seq(
          "struct",
          repeat($.attribute_declaration),
          optional($.attribute_specifier),
          optional($.ms_declspec_modifier),
          choice(
            seq(field("name", $._type_identifier), field("body", optional($.field_declaration_list))),
            field("body", $.field_declaration_list),
          ),
          optional($.attribute_specifier),
        ),
      ),

    union_specifier: ($) =>
      prec.right(
        seq(
          "union",
          repeat($.attribute_declaration),
          optional($.attribute_specifier),
          optional($.ms_declspec_modifier),
          choice(
            seq(field("name", $._type_identifier), field("body", optional($.field_declaration_list))),
            field("body", $.field_declaration_list),
          ),
          optional($.attribute_specifier),
        ),
      ),

    field_declaration_list: ($) => seq("{", repeat($._field_declaration_list_item), "}"),

    _field_declaration_list_item: ($) =>
      choice(
        $.field_declaration,
        ";",
        $.preproc_def,
        $.preproc_function_def,
        $.preproc_call,
        alias($.preproc_if_in_field_declaration_list, $.preproc_if),
        alias($.preproc_ifdef_in_field_declaration_list, $.preproc_ifdef),
      ),

    field_declaration: ($) =>
      seq($._declaration_specifiers, optional($._field_declaration_declarator), optional($.attribute_specifier), ";"),
    _field_declaration_declarator: ($) =>
      commaSep1(
        choice(
          seq(
            field("declarator", $._field_declarator),
            repeat($._trailing_macro_modifier),
            optional($.bitfield_clause),
          ),
          // an unnamed bit-field: `int : 3;`
          $.bitfield_clause,
        ),
      ),

    bitfield_clause: ($) => seq(":", $.expression),

    enumerator: ($) =>
      seq(
        field("name", $.identifier),
        repeat(choice($.attribute_declaration, $.attribute_specifier)),
        optional(seq("=", field("value", $.expression))),
      ),

    variadic_parameter: (_) => "...",

    parameter_list: ($) =>
      seq("(", choice(commaSep(choice($.parameter_declaration, $.variadic_parameter)), $.compound_statement), ")"),
    _old_style_parameter_list: ($) => seq("(", commaSep(choice($.identifier, $.variadic_parameter)), ")"),

    parameter_declaration: ($) =>
      seq(
        $._declaration_specifiers,
        optional(
          choice(
            seq(field("declarator", $._declarator), repeat($._trailing_macro_modifier)),
            field("declarator", $._abstract_declarator),
          ),
        ),
        repeat($.attribute_specifier),
      ),

    // Statements

    attributed_statement: ($) => seq(repeat1($.attribute_declaration), $.statement),

    statement: ($) => choice($.case_statement, $._non_case_statement),

    _non_case_statement: ($) =>
      choice(
        $.attributed_statement,
        $.labeled_statement,
        $.compound_statement,
        $.expression_statement,
        $.if_statement,
        $.switch_statement,
        $.do_statement,
        $.while_statement,
        $.for_statement,
        $.return_statement,
        $.break_statement,
        $.continue_statement,
        $.goto_statement,
        $.seh_try_statement,
        $.seh_leave_statement,
      ),

    _top_level_statement: ($) =>
      choice(
        $.case_statement,
        $.attributed_statement,
        $.labeled_statement,
        $.compound_statement,
        alias($._top_level_expression_statement, $.expression_statement),
        $.if_statement,
        $.switch_statement,
        $.do_statement,
        $.while_statement,
        $.for_statement,
        $.return_statement,
        $.break_statement,
        $.continue_statement,
        $.goto_statement,
      ),

    labeled_statement: ($) =>
      prec.right(seq(field("label", $._statement_identifier), ":", optional(choice($.declaration, $.statement)))),

    // This is missing binary expressions, others were kept so that macro code can be parsed better and code examples
    _top_level_expression_statement: ($) => seq(optional($._expression_not_binary), ";"),

    expression_statement: ($) => seq(optional(choice($.expression, $.comma_expression)), ";"),

    if_statement: ($) =>
      prec.right(
        seq(
          "if",
          field("condition", $.parenthesized_expression),
          field("consequence", $.statement),
          optional(field("alternative", $.else_clause)),
        ),
      ),

    else_clause: ($) => seq("else", $.statement),

    switch_statement: ($) => seq("switch", field("condition", $.parenthesized_expression), field("body", $.statement)),

    case_statement: ($) =>
      prec.right(
        seq(
          choice(
            seq("case", field("value", $.expression), optional(seq("...", field("end", $.expression)))),
            "default",
          ),
          ":",
          repeat(choice($._non_case_statement, $.declaration, $.type_definition)),
        ),
      ),

    while_statement: ($) => seq("while", field("condition", $.parenthesized_expression), field("body", $.statement)),

    do_statement: ($) =>
      seq("do", field("body", $.statement), "while", field("condition", $.parenthesized_expression), ";"),

    for_statement: ($) => seq("for", "(", $._for_statement_body, ")", field("body", $.statement)),
    _for_statement_body: ($) =>
      seq(
        choice(
          field("initializer", $.declaration),
          seq(field("initializer", optional(choice($.expression, $.comma_expression))), ";"),
        ),
        field("condition", optional(choice($.expression, $.comma_expression))),
        ";",
        field("update", optional(choice($.expression, $.comma_expression))),
      ),

    return_statement: ($) => seq("return", optional(choice($.expression, $.comma_expression)), ";"),

    break_statement: (_) => seq("break", ";"),

    continue_statement: (_) => seq("continue", ";"),

    goto_statement: ($) =>
      seq(
        "goto",
        choice(
          field("label", $._statement_identifier),
          // GNU computed goto: goto *ptr;
          seq("*", field("label", $.expression)),
        ),
        ";",
      ),

    seh_try_statement: ($) =>
      seq("__try", field("body", $.compound_statement), choice($.seh_except_clause, $.seh_finally_clause)),

    seh_except_clause: ($) =>
      seq("__except", field("filter", $.parenthesized_expression), field("body", $.compound_statement)),

    seh_finally_clause: ($) => seq("__finally", field("body", $.compound_statement)),

    seh_leave_statement: (_) => seq("__leave", ";"),

    // Expressions

    expression: ($) => choice($._expression_not_binary, $.binary_expression),

    _expression_not_binary: ($) =>
      choice(
        $.conditional_expression,
        $.assignment_expression,
        $.unary_expression,
        $.update_expression,
        $.cast_expression,
        $.pointer_expression,
        $.sizeof_expression,
        $.alignof_expression,
        $.offsetof_expression,
        $.va_arg_expression,
        $.generic_expression,
        $.subscript_expression,
        $.call_expression,
        $.field_expression,
        $.compound_literal_expression,
        $.identifier,
        $.number_literal,
        $._string,
        $.true,
        $.false,
        $.null,
        $.char_literal,
        $.parenthesized_expression,
        $.gnu_asm_expression,
        $.extension_expression,
      ),

    _string: ($) => prec.left(choice($.string_literal, $.concatenated_string)),

    comma_expression: ($) =>
      seq(field("left", $.expression), ",", field("right", choice($.expression, $.comma_expression))),

    conditional_expression: ($) =>
      prec.right(
        PREC.CONDITIONAL,
        seq(
          field("condition", $.expression),
          "?",
          optional(field("consequence", choice($.expression, $.comma_expression))),
          ":",
          field("alternative", $.expression),
        ),
      ),

    _assignment_left_expression: ($) =>
      choice(
        $.identifier,
        $.call_expression,
        $.field_expression,
        $.pointer_expression,
        $.subscript_expression,
        $.parenthesized_expression,
      ),

    assignment_expression: ($) =>
      prec.right(
        PREC.ASSIGNMENT,
        seq(
          field("left", $._assignment_left_expression),
          field("operator", choice("=", "*=", "/=", "%=", "+=", "-=", "<<=", ">>=", "&=", "^=", "|=")),
          field("right", $.expression),
        ),
      ),

    pointer_expression: ($) =>
      prec.left(PREC.CAST, seq(field("operator", choice("*", "&")), field("argument", $.expression))),

    unary_expression: ($) =>
      prec.left(PREC.UNARY, seq(field("operator", choice("!", "~", "-", "+")), field("argument", $.expression))),

    binary_expression: ($) => {
      const table = [
        ["+", PREC.ADD],
        ["-", PREC.ADD],
        ["*", PREC.MULTIPLY],
        ["/", PREC.MULTIPLY],
        ["%", PREC.MULTIPLY],
        ["||", PREC.LOGICAL_OR],
        ["&&", PREC.LOGICAL_AND],
        ["|", PREC.INCLUSIVE_OR],
        ["^", PREC.EXCLUSIVE_OR],
        ["&", PREC.BITWISE_AND],
        ["==", PREC.EQUAL],
        ["!=", PREC.EQUAL],
        [">", PREC.RELATIONAL],
        [">=", PREC.RELATIONAL],
        ["<=", PREC.RELATIONAL],
        ["<", PREC.RELATIONAL],
        ["<<", PREC.SHIFT],
        [">>", PREC.SHIFT],
      ];

      return choice(
        ...table.map(([operator, precedence]) => {
          return prec.left(
            precedence,
            seq(
              field("left", $.expression),
              // @ts-ignore
              field("operator", operator),
              field("right", $.expression),
            ),
          );
        }),
      );
    },

    update_expression: ($) => {
      const argument = field("argument", $.expression);
      const operator = field("operator", choice("--", "++"));
      return prec.right(PREC.UNARY, choice(seq(operator, argument), seq(argument, operator)));
    },

    cast_expression: ($) =>
      prec(PREC.CAST, seq("(", field("type", $.type_descriptor), ")", field("value", $.expression))),

    type_descriptor: ($) =>
      seq(
        repeat(choice($.type_qualifier, $._macro_modifier)),
        field("type", $.type_specifier),
        repeat(choice($.type_qualifier, $._macro_modifier)),
        field("declarator", optional($._abstract_declarator)),
      ),

    sizeof_expression: ($) =>
      prec(
        PREC.SIZEOF,
        seq(
          "sizeof",
          choice(field("value", prec.dynamic(1, $.expression)), seq("(", field("type", $.type_descriptor), ")")),
        ),
      ),

    alignof_expression: ($) =>
      prec(
        PREC.SIZEOF,
        seq(
          choice("__alignof__", "__alignof", "_alignof", "alignof", "_Alignof"),
          seq("(", field("type", $.type_descriptor), ")"),
        ),
      ),

    // `va_arg` takes a type name, which is not an expression
    va_arg_expression: ($) =>
      seq("va_arg", "(", field("list", $.expression), ",", field("type", $.type_descriptor), ")"),

    offsetof_expression: ($) =>
      prec(
        PREC.OFFSETOF,
        seq("offsetof", seq("(", field("type", $.type_descriptor), ",", field("member", $._field_identifier), ")")),
      ),

    generic_expression: ($) =>
      prec(
        PREC.CALL,
        seq("_Generic", "(", $.expression, ",", commaSep1(seq($.type_descriptor, ":", $.expression)), ")"),
      ),

    subscript_expression: ($) =>
      prec(PREC.SUBSCRIPT, seq(field("argument", $.expression), "[", field("index", $.expression), "]")),

    // `(f)(x)` stays a call where a cast reads it too
    call_expression: ($) =>
      prec(
        PREC.CALL,
        choice(
          prec.dynamic(1, seq(field("function", $.parenthesized_expression), field("arguments", $.argument_list))),
          seq(field("function", $.expression), field("arguments", $.argument_list)),
        ),
      ),

    gnu_asm_expression: ($) =>
      prec(
        PREC.CALL,
        seq(
          choice("asm", "__asm__", "__asm"),
          repeat($.gnu_asm_qualifier),
          "(",
          field("assembly_code", $._string),
          optional(
            seq(
              field("output_operands", $.gnu_asm_output_operand_list),
              optional(
                seq(
                  field("input_operands", $.gnu_asm_input_operand_list),
                  optional(
                    seq(field("clobbers", $.gnu_asm_clobber_list), optional(field("goto_labels", $.gnu_asm_goto_list))),
                  ),
                ),
              ),
            ),
          ),
          ")",
        ),
      ),

    gnu_asm_qualifier: (_) => choice("volatile", "__volatile__", "inline", "goto"),

    gnu_asm_output_operand_list: ($) => seq(":", commaSep(field("operand", $.gnu_asm_output_operand))),

    gnu_asm_output_operand: ($) =>
      seq(
        optional(seq("[", field("symbol", $.identifier), "]")),
        field("constraint", $.string_literal),
        "(",
        field("value", $.expression),
        ")",
      ),

    gnu_asm_input_operand_list: ($) => seq(":", commaSep(field("operand", $.gnu_asm_input_operand))),

    gnu_asm_input_operand: ($) =>
      seq(
        optional(seq("[", field("symbol", $.identifier), "]")),
        field("constraint", $.string_literal),
        "(",
        field("value", $.expression),
        ")",
      ),

    gnu_asm_clobber_list: ($) => seq(":", commaSep(field("register", $._string))),

    gnu_asm_goto_list: ($) => seq(":", commaSep(field("label", $.identifier))),

    extension_expression: ($) => seq("__extension__", $.expression),

    // Allow compound statements and designated initializers as macro arguments, including trailing commas. For example:
    // MYFORLOOP(1, 10, i, { foo(i); bar(i); })
    // PARAMS(.foo = foo, .bar = { bar, 1 },)
    argument_list: ($) =>
      seq(
        "(",
        commaSep(
          choice(
            $.expression,
            $.compound_statement,
            $.initializer_pair,
            alias($._argument_type_descriptor, $.type_descriptor),
            // `__attribute__((const))`
            alias(choice("const", "volatile"), $.identifier),
          ),
        ),
        optional(","),
        ")",
      ),

    // A type name no expression can be mistaken for: it starts with a type keyword, or it is a name
    // followed only by `*`.
    _argument_type_descriptor: ($) =>
      prec.dynamic(
        // below any declaration reading of the same text, `T *(*f)(T *) = x;`
        -20,
        choice(
          seq(
            repeat($._argument_qualifier),
            field(
              "type",
              choice($.struct_specifier, $.union_specifier, $.enum_specifier, $.sized_type_specifier, $.primitive_type),
            ),
            repeat($._argument_qualifier),
            field("declarator", optional($._abstract_declarator)),
          ),
          seq(
            repeat1($._argument_qualifier),
            field("type", $._type_identifier),
            repeat($._argument_qualifier),
            field("declarator", optional($._abstract_declarator)),
          ),
          seq(
            field("type", $._type_identifier),
            field("declarator", alias($._argument_pointer_declarator, $.abstract_pointer_declarator)),
          ),
        ),
      ),
    // The other qualifier spellings stay identifiers in argument position: `__attribute__((noreturn))`
    _argument_qualifier: ($) => alias(choice("const", "volatile"), $.type_qualifier),
    _argument_pointer_declarator: ($) =>
      seq(
        "*",
        repeat($.type_qualifier),
        field("declarator", optional(alias($._argument_pointer_declarator, $.abstract_pointer_declarator))),
      ),

    field_expression: ($) =>
      seq(
        prec(PREC.FIELD, seq(field("argument", $.expression), field("operator", choice(".", "->")))),
        field("field", $._field_identifier),
      ),

    compound_literal_expression: ($) =>
      seq(
        "(",
        field("storage_class", repeat($.storage_class_specifier)),
        field("type", $.type_descriptor),
        ")",
        field("value", $.initializer_list),
      ),

    parenthesized_expression: ($) => seq("(", choice($.expression, $.comma_expression, $.compound_statement), ")"),

    initializer_list: ($) =>
      seq(
        "{",
        repeat(
          prec(
            1,
            choice(
              seq($.initializer_pair, ","),
              seq($.expression, ","),
              seq($.initializer_list, ","),
              // A standalone preprocessor directive (e.g. a #line marker emitted when
              // an X-macro #include expands inside the initializer) needs no comma.
              seq($.preproc_call, optional(",")),
            ),
          ),
        ),
        optional(choice($.initializer_pair, $.expression, $.initializer_list)),
        optional(","),
        "}",
      ),

    initializer_pair: ($) =>
      choice(
        seq(
          field(
            "designator",
            repeat1(choice($.subscript_designator, $.field_designator, $.subscript_range_designator)),
          ),
          "=",
          field("value", choice($.expression, $.initializer_list)),
        ),
        seq(field("designator", $._field_identifier), ":", field("value", choice($.expression, $.initializer_list))),
      ),

    subscript_designator: ($) => seq("[", $.expression, "]"),

    subscript_range_designator: ($) => seq("[", field("start", $.expression), "...", field("end", $.expression), "]"),

    field_designator: ($) => seq(".", $._field_identifier),

    number_literal: (_) => {
      const separator = "'";
      const hex = /[0-9a-fA-F]/;
      const decimal = /[0-9]/;
      const hexDigits = seq(repeat1(hex), repeat(seq(separator, repeat1(hex))));
      const decimalDigits = seq(repeat1(decimal), repeat(seq(separator, repeat1(decimal))));
      return token(
        seq(
          optional(/[-\+]/),
          choice(
            seq(
              choice(decimalDigits, seq(/0[bB]/, decimalDigits), seq(/0[xX]/, hexDigits)),
              optional(seq(".", optional(hexDigits))),
            ),
            seq(optional(/0[xX]/), ".", decimalDigits),
          ),
          optional(seq(/[eEpP]/, optional(seq(optional(/[-\+]/), hexDigits)))),
          /[uUlLwWfFbBdD]*/,
        ),
      );
    },

    char_literal: ($) =>
      seq(
        choice("L'", "u'", "U'", "u8'", "'"),
        repeat1(choice($.escape_sequence, alias(token.immediate(/[^\n']/), $.character))),
        "'",
      ),

    // Must concatenate at least 2 nodes, one of which must be a string_literal.
    // Identifier is added to parse macros that are strings, like PRIu64.
    concatenated_string: ($) =>
      prec.right(
        seq(
          choice(
            seq($.identifier, $.string_literal),
            seq($.string_literal, $.string_literal),
            seq($.string_literal, $.identifier),
          ),
          repeat(choice($.string_literal, $.identifier)),
        ),
      ),

    string_literal: ($) =>
      seq(
        choice('L"', 'u"', 'U"', 'u8"', '"'),
        repeat(choice(alias(token.immediate(prec(1, /[^\\"\n]+/)), $.string_content), $.escape_sequence)),
        '"',
      ),

    escape_sequence: (_) =>
      token(
        prec(
          1,
          seq(
            "\\",
            choice(
              /[^xuU]/,
              /[xuo]\{[0-9a-fA-F]+\}/,
              /N\{[^}\n]+\}/,
              /\d{2,3}/,
              /x[0-9a-fA-F]{1,4}/,
              /u[0-9a-fA-F]{4}/,
              /U[0-9a-fA-F]{8}/,
            ),
          ),
        ),
      ),

    system_lib_string: (_) => token(seq("<", repeat(choice(/[^>\n]/, "\\>")), ">")),

    true: (_) => token(choice("TRUE", "true")),
    false: (_) => token(choice("FALSE", "false")),
    null: (_) => choice("NULL", "nullptr"),

    identifier: (_) =>
      /(\p{XID_Start}|\$|_|\\u[0-9A-Fa-f]{4}|\\U[0-9A-Fa-f]{8})(\p{XID_Continue}|\$|\\u[0-9A-Fa-f]{4}|\\U[0-9A-Fa-f]{8})*/,

    _type_identifier: ($) => alias($.identifier, $.type_identifier),
    _field_identifier: ($) => alias($.identifier, $.field_identifier),
    _statement_identifier: ($) => alias($.identifier, $.statement_identifier),

    _empty_declaration: ($) => seq(repeat($.ms_declspec_modifier), $.type_specifier, ";"),

    macro_type_specifier: ($) =>
      prec.dynamic(-1, seq(field("name", $.identifier), "(", field("type", $.type_descriptor), ")")),

    // C11 6.4.9: a block comment ends at the first `*/`; block comments do not nest.
    comment: (_) => token(choice(seq("//", /(\\+(.|\r?\n)|[^\\\n])*/), seq("/*", /([^*]|\*+[^*/])*\*+/, "/"))),
  },
});

/**
 *
 * @param {string} suffix
 *
 * @param {RuleBuilder<string>} content
 *
 * @param {number} precedence
 *
 * @returns {RuleBuilders<string, string>}
 */
function preprocIf(suffix, content, precedence = 0) {
  /**
   *
   * @param {GrammarSymbols<string>} $
   *
   * @returns {ChoiceRule}
   */
  function alternativeBlock($) {
    return choice(
      suffix ? alias($["preproc_else" + suffix], $.preproc_else) : $.preproc_else,
      suffix ? alias($["preproc_elif" + suffix], $.preproc_elif) : $.preproc_elif,
      suffix ? alias($["preproc_elifdef" + suffix], $.preproc_elifdef) : $.preproc_elifdef,
    );
  }

  return {
    ["preproc_if" + suffix]: ($) =>
      prec(
        precedence,
        seq(
          preprocessor("if"),
          field("condition", $._preproc_expression),
          "\n",
          repeat(content($)),
          field("alternative", optional(alternativeBlock($))),
          preprocessor("endif"),
        ),
      ),

    ["preproc_ifdef" + suffix]: ($) =>
      prec(
        precedence,
        seq(
          choice(preprocessor("ifdef"), preprocessor("ifndef")),
          field("name", $.identifier),
          repeat(content($)),
          field("alternative", optional(alternativeBlock($))),
          preprocessor("endif"),
        ),
      ),

    ["preproc_else" + suffix]: ($) => prec(precedence, seq(preprocessor("else"), repeat(content($)))),

    ["preproc_elif" + suffix]: ($) =>
      prec(
        precedence,
        seq(
          preprocessor("elif"),
          field("condition", $._preproc_expression),
          "\n",
          repeat(content($)),
          field("alternative", optional(alternativeBlock($))),
        ),
      ),

    ["preproc_elifdef" + suffix]: ($) =>
      prec(
        precedence,
        seq(
          choice(preprocessor("elifdef"), preprocessor("elifndef")),
          field("name", $.identifier),
          repeat(content($)),
          field("alternative", optional(alternativeBlock($))),
        ),
      ),
  };
}

/**
 * Modifiers with at most two macro annotations among them. Unbounded, a run of bare names would parse in quadratic
 * time, because each of them could be the type.
 *
 * @param {Rule} modifier
 *
 * @param {Rule} macro
 *
 * @returns {SeqRule}
 */
function annotated(modifier, macro) {
  return seq(repeat(modifier), optional(seq(macro, repeat(modifier), optional(seq(macro, repeat(modifier))))));
}

/**
 * Creates a preprocessor regex rule
 *
 * @param {RegExp | Rule | string} command
 *
 * @returns {AliasRule}
 */
function preprocessor(command) {
  return alias(new RegExp("#[ \t]*" + command), "#" + command);
}

/**
 * Creates a rule to optionally match one or more of the rules separated by a comma
 *
 * @param {Rule} rule
 *
 * @returns {ChoiceRule}
 */
function commaSep(rule) {
  return optional(commaSep1(rule));
}

/**
 * Creates a rule to match one or more of the rules separated by a comma
 *
 * @param {Rule} rule
 *
 * @returns {SeqRule}
 */
function commaSep1(rule) {
  return seq(rule, repeat(seq(",", rule)));
}

export default Object.assign(cGrammar, {
  PREC,
  preprocIf,
  preprocessor,
  commaSep,
  commaSep1,
});
export { PREC, preprocIf, preprocessor, commaSep, commaSep1 };
