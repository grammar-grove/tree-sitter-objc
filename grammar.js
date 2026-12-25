/**
 * @file Objective-C grammar for tree-sitter
 * @author Amaan Qureshi <amaanq12@gmail.com>
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

import C from "./grammar/c.js";

const { preprocIf, preprocessor, commaSep, commaSep1 } = C;

// Welcome to Hell
export default grammar(C, {
  name: "objc",

  extras: ($) => [/\u00A0|\s|\\\r?\n/, $.comment],

  conflicts: ($, original) =>
    original
      .filter((e) => !(e.length == 2 && e[0].name == "type_qualifier" && e[1].name == "extension_expression"))
      .concat([
        [$.enumerator],
        [$.type_specifier, $.argument_list],
        [$.type_descriptor, $.argument_list],
        [$._declaration_specifiers, $._annotation],
        [$.type_specifier, $.macro_type_specifier, $._annotation_call],
        [$._old_style_pointer_declarator, $._declaration_modifiers],
        [$._macro_modifier, $.type_specifier, $.expression],
        [$._declaration_specifiers, $.array_type_specifier],
        [$._macro_modifier, $.type_specifier, $.expression, $.attribute_macro],
        [$._macro_modifier, $.type_specifier, $.attribute_macro],
        [$.enum_specifier],
        [$.expression, $.generic_specifier],
        [$._declarator, $.type_specifier, $.generic_specifier],
        [$._declaration_modifiers, $.attributed_declarator],
        [$._declarator, $.type_specifier, $.sized_type_specifier],
        [$.attribute, $.expression],
        [$.parameterized_arguments],
        [$.string_literal],
        [$.extension_expression, $.range_expression],
        [$.abstract_array_declarator, $.array_type_specifier],
        [$._type_definition_type],
        [
          $._declaration_specifiers,
          $.protocol_forward_declaration,
          $._class_interface_header,
          $._class_implementation_header,
          $.protocol_declaration,
        ],
        [$.type_specifier, $.expression, $.attribute_macro],
        [$.type_specifier, $.attribute_macro],
        [$._declaration_modifiers, $.attributed_type_declarator],
        [$._declarator, $._declaration_declarator],
        [$.type_descriptor, $.atomic_declaration],
      ]),

  inline: ($, original) =>
    original.concat([
      $.method_selector,
      $.method_selector_no_list,
      $.keyword_selector,
      $.interface_declaration,
      $.typedefed_identifier,
      $.keyword_identifier,
    ]),

  supertypes: ($, original) => original.concat([$.specifier_qualifier]),

  rules: {
    _top_level_item: ($, original) =>
      choice(
        original,
        $.class_declaration,
        $.class_interface,
        $.class_implementation,
        $.protocol_declaration,
        $.protocol_forward_declaration,
        $.module_import,
        $.compatibility_alias_declaration,
        $.preproc_undef,
        $.preproc_linemarker,
        $.audit_marker,
      ),

    _block_item: ($, original) =>
      choice(
        original,
        $.class_declaration,
        $.class_interface,
        $.class_implementation,
        $.protocol_declaration,
        $.protocol_forward_declaration,
        $.module_import,
        $.compatibility_alias_declaration,
        $.preproc_undef,
        $.preproc_linemarker,
        $.audit_marker,
      ),

    declaration: ($) =>
      seq(
        choice(
          $._declaration_specifiers,
          // C23 type inference: `auto x = 1;` has a storage class and no type
          prec.dynamic(-1, alias("auto", $.storage_class_specifier)),
        ),
        commaSep1(
          prec.right(
            field(
              "declarator",
              choice(
                seq(optional($.ms_call_modifier), $._declaration_declarator, optional($.gnu_asm_expression)),
                $.init_declarator,
                seq($.type_qualifier, $.identifier),
              ),
            ),
          ),
        ),
        optional($._declaration_modifiers),
        ";",
      ),

    type_definition: ($) => choice($._macro_enum_definition, $._plain_type_definition),

    // `typedef NS_ENUM(NSInteger, Name) { ... };` names the type inside the macro
    _macro_enum_definition: ($) =>
      seq(
        optional("__extension__"),
        "typedef",
        field("type", alias($.macro_enum_specifier, $.enum_specifier)),
        repeat($._declaration_modifiers),
        ";",
      ),

    macro_enum_specifier: ($) =>
      seq(
        choice(
          seq(
            choice("NS_ENUM", "NS_OPTIONS", "NS_CLOSED_ENUM", "CF_ENUM", "CF_OPTIONS", "CF_CLOSED_ENUM"),
            "(",
            field("underlying_type", choice($._type_identifier, $.primitive_type, $.sized_type_specifier)),
          ),
          seq("NS_ERROR_ENUM", "(", field("domain", $.identifier)),
        ),
        ",",
        field("name", $._type_identifier),
        ")",
        field("body", $.enumerator_list),
      ),

    // Markers from the system headers that expand to pragmas or nothing and take no semicolon
    audit_marker: ($) =>
      choice(
        "NS_ASSUME_NONNULL_BEGIN",
        "NS_ASSUME_NONNULL_END",
        "CF_ASSUME_NONNULL_BEGIN",
        "CF_ASSUME_NONNULL_END",
        "CF_EXTERN_C_BEGIN",
        "CF_EXTERN_C_END",
        "CF_IMPLICIT_BRIDGING_ENABLED",
        "CF_IMPLICIT_BRIDGING_DISABLED",
        seq(choice("NS_HEADER_AUDIT_BEGIN", "NS_HEADER_AUDIT_END"), "(", commaSep1($.identifier), ")"),
      ),

    _plain_type_definition: ($) =>
      seq(
        optional("__extension__"),
        optional($.ms_declspec_modifier),
        "typedef",
        optional($.attribute_specifier),
        optional($.ms_declspec_modifier),
        $._type_definition_type,
        $._type_definition_declarators,
        ";",
      ),

    _type_definition_type: ($) =>
      seq(
        repeat($.type_qualifier),
        optional($.attribute_specifier),
        field("type", $.type_specifier),
        optional($.ms_declspec_modifier),
        repeat($.type_qualifier),
      ),

    _type_definition_declarators: ($) =>
      seq(
        commaSep1(field("declarator", $._type_declarator)),
        repeat(choice($._annotation, $._trailing_macro_modifier)),
      ),

    _declaration_modifiers: ($, original) =>
      choice(original, $.availability_attribute_specifier, $.attribute_declaration),

    parameter_declaration: ($) =>
      seq(
        $._declaration_specifiers,
        optional(
          field("declarator", choice(seq($._declarator, optional($._declaration_modifiers)), $._abstract_declarator)),
        ),
      ),

    _non_case_statement: ($, original) =>
      choice(
        ...original.members.filter(
          (member) => member.name !== "seh_try_statement" && member.name !== "seh_leave_statement",
        ),
        $.try_statement,
        $.throw_statement,
        $.synchronized_statement,
        $.ms_asm_block,
      ),

    attribute: ($) =>
      seq(
        optional(seq(field("prefix", $.identifier), "::")),
        field("name", $.identifier),
        optional(seq("(", commaSep($.expression), ")")),
      ),

    attribute_declaration: ($) => seq("[", "[", commaSep1($.attribute), "]", "]"),

    _expression_not_binary: ($, original) =>
      choice(
        original,
        $.message_expression,
        $.selector_expression,
        $.available_expression,
        $.range_expression,
        $.block_literal,
        $.dictionary_literal,
        $.array_literal,
        $.at_expression,
        $.encode_expression,
        $.keyword_identifier,
      ),

    cast_expression: ($) =>
      prec(
        C.PREC.CAST,
        choice(
          seq(
            "(",
            field("type", choice($.type_descriptor, $.typeof_specifier, $.parameterized_arguments)),
            ")",
            field("value", $.expression),
          ),
          seq(choice("__real", "__imag"), field("value", $.expression)),
        ),
      ),

    argument_list: ($) =>
      seq(
        "(",
        choice(
          seq(
            commaSep(
              choice(
                seq(optional($.type_qualifier), choice($.expression, $.typeof_specifier)),
                // `__attribute__((__const__))`
                alias(choice("const", "__const", "__const__", "volatile", "__volatile", "__volatile__"), $.identifier),
                $.compound_statement,
                $.initializer_pair,
              ),
            ),
            optional(","),
          ),
          seq($._type_identifier, token.immediate("<"), commaSep1($.type_name), ">"),
          $.objc_bridge,
          $.availability,
        ),
        ")",
      ),

    objc_bridge: ($) =>
      seq(
        "objc_bridge_related",
        "(",
        $.expression,
        ",",
        optional(seq($.expression, ":")),
        ",",
        optional($.expression),
        ")",
      ),

    compound_statement: ($) => seq(optional("@autoreleasepool"), "{", repeat($._block_item), "}"),

    availability: ($) =>
      seq("availability", "(", commaSep1(seq($.identifier, optional(seq("=", choice($.version, $.expression))))), ")"),
    version: ($) =>
      prec.right(
        choice(
          $.platform,
          $.version_number,
          seq($.platform, "(", commaSep1(choice($.number_literal, $.version_number, $.identifier)), ")"),
        ),
      ),
    version_number: (_) => /\d+([\._]\d+)*/,
    platform: (_) => choice("ios", "tvos", "macos", "macosx", "watchos"),

    _declarator: ($, original) => prec.right(choice(...original.members, $.block_pointer_declarator)),

    _abstract_declarator: ($, original) => choice(original, $.abstract_block_pointer_declarator),

    _field_declarator: ($, original) =>
      choice(original, alias($.block_pointer_field_declarator, $.block_pointer_declarator)),

    _type_declarator: ($, original) =>
      choice(...original.members, alias($.block_pointer_type_declarator, $.block_pointer_declarator)),

    _declaration_declarator: ($, original) => prec.right(choice(...original.members, $.block_pointer_declarator)),

    for_statement: ($, original) =>
      choice(
        original,
        prec(
          1,
          seq(
            "for",
            "(",
            choice(seq($._declaration_specifiers, $._declarator, repeat($.type_qualifier)), $.identifier),
            "in",
            $.expression,
            ")",
            $._non_case_statement,
          ),
        ),
      ),

    type_qualifier: (_, original) =>
      prec.right(
        choice(
          original,
          "nullable",
          "_Nonnull",
          "_Nullable",
          "_Nullable_result",
          "_Null_unspecified",
          "__autoreleasing",
          "__block",
          "__bridge",
          "__bridge_retained",
          "__bridge_transfer",
          "__complex",
          "__const",
          "__imag",
          "__kindof",
          "__nonnull",
          "__nullable",
          "__ptrauth_objc_class_ro",
          "__ptrauth_objc_isa_pointer",
          "__ptrauth_objc_super_pointer",
          "__real",
          "__strong",
          "__unsafe_unretained",
          "__unused",
          "__weak",
        ),
      ),

    storage_class_specifier: (_, original) =>
      choice(
        original,
        "__inline__",
        "CG_EXTERN",
        "CG_INLINE",
        "FOUNDATION_EXPORT",
        "FOUNDATION_EXTERN",
        "FOUNDATION_STATIC_INLINE",
        "IBOutlet",
        "IBInspectable",
        "IB_DESIGNABLE",
        "NS_INLINE",
        "NS_VALID_UNTIL_END_OF_SCOPE",
        "OBJC_EXPORT",
        "OBJC_ROOT_CLASS",
        "UIKIT_EXTERN",
      ),

    preproc_include: ($) =>
      seq(
        field("directive", choice(preprocessor("include"), preprocessor("import"))),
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

    module_import: ($) => seq("@import", field("path", seq($.identifier, repeat(seq(".", $.identifier)))), ";"),

    ...preprocIf("", ($) => prec(2, choice($._block_item, $.attribute_specifier, $.property_implementation))),
    ...preprocIf("_in_implementation_definition", ($) => prec(2, $.implementation_definition)),
    ...preprocIf("_in_interface_declaration", ($) => prec(2, $.interface_declaration)),

    preproc_undef: ($) => seq(preprocessor("undef"), field("name", $.identifier), token.immediate(/\r?\n/)),

    preproc_linemarker: ($) =>
      seq(
        "#",
        $.number_literal,
        field("filename", $.string_literal),
        optional(seq(field("row", $.number_literal), optional(field("column", $.number_literal)))),
        token.immediate(/\r?\n/),
      ),

    attribute_specifier: ($) =>
      seq(
        choice("__attribute__", "__attribute"),
        "(",
        choice($.argument_list, seq("(", commaSep1(choice("noreturn", "nothrow")), ")")),
        ")",
      ),

    availability_attribute_specifier: ($) =>
      choice(
        "NS_AUTOMATED_REFCOUNT_UNAVAILABLE",
        "NS_ROOT_CLASS",
        "NS_UNAVAILABLE",
        "NS_REQUIRES_NIL_TERMINATION",
        "CF_RETURNS_RETAINED",
        "CF_RETURNS_NOT_RETAINED",
        "DEPRECATED_ATTRIBUTE",
        "UI_APPEARANCE_SELECTOR",
        "UNAVAILABLE_ATTRIBUTE",
        "NS_STRING_ENUM",
        "NS_EXTENSIBLE_STRING_ENUM",
        "NS_TYPED_ENUM",
        "NS_TYPED_EXTENSIBLE_ENUM",
        seq(
          choice(
            "CF_FORMAT_FUNCTION",
            "NS_AVAILABLE",
            "__IOS_AVAILABLE",
            "NS_AVAILABLE_IOS",
            "API_AVAILABLE",
            "API_UNAVAILABLE",
            "API_DEPRECATED",
            "API_DEPRECATED_WITH_REPLACEMENT",
            "NS_ENUM_AVAILABLE_IOS",
            "NS_DEPRECATED_IOS",
            "NS_ENUM_DEPRECATED_IOS",
            "NS_FORMAT_FUNCTION",
            "DEPRECATED_MSG_ATTRIBUTE",
            "__deprecated_msg",
            "__deprecated_enum_msg",
            "NS_SWIFT_NAME",
            "NS_SWIFT_UNAVAILABLE",
            "NS_EXTENSION_UNAVAILABLE_IOS",
            "NS_CLASS_AVAILABLE_IOS",
            "NS_CLASS_DEPRECATED_IOS",
            "__OSX_AVAILABLE_STARTING",
          ),
          "(",
          commaSep1(
            choice(
              $.string_literal,
              $.concatenated_string,
              $.version,
              $.method_identifier,
              $.identifier,
              seq($.identifier, "(", optional($.method_identifier), ")"),
            ),
          ),
          ")",
        ),
      ),

    enum_specifier: ($) =>
      seq(
        "enum",
        optional($.attribute_specifier),
        optional($.ms_declspec_modifier),
        choice(
          seq(
            field("name", $._type_identifier),
            optional(
              seq(":", field("underlying_type", choice($._type_identifier, $.primitive_type, $.sized_type_specifier))),
            ),
            field("body", optional($.enumerator_list)),
          ),
          seq(
            optional(seq(":", field("base", choice($._type_identifier, $.primitive_type, $.sized_type_specifier)))),
            field("body", $.enumerator_list),
          ),
        ),
        optional($.attribute_specifier),
      ),

    enumerator: ($) =>
      seq(
        field("name", $.identifier),
        repeat(choice($._enumerator_attribute, alias($.identifier, $.macro_modifier))),
        optional(seq("=", field("value", $.expression), repeat($._enumerator_attribute))),
      ),

    _enumerator_attribute: ($) =>
      choice($.availability_attribute_specifier, $.attribute_specifier, $.attribute_declaration),

    union_specifier: ($) =>
      prec.right(
        seq(
          "union",
          optional($.attribute_specifier),
          optional($.ms_declspec_modifier),
          choice(
            seq(field("name", $._type_identifier), field("body", optional($.field_declaration_list))),
            field("body", $.field_declaration_list),
          ),
          optional($.attribute_specifier),
        ),
      ),

    protocol_forward_declaration: ($) =>
      seq(repeat(choice($._declaration_modifiers, $.attribute_macro)), "@protocol", commaSep1($.identifier), ";"),

    class_declaration: ($) => seq("@", "class", commaSep1(seq($.identifier, optional($.parameterized_arguments))), ";"),

    class_interface: ($) =>
      seq(
        $._class_interface_header,
        optional($._type_params),
        optional($._class_interface_inheritance),
        optional($.parameterized_arguments),
        optional($.instance_variables),
        repeat($.interface_declaration),
        "@end",
      ),

    // an object-like macro such as `GPB_FINAL` before a class or protocol
    attribute_macro: ($) => $.identifier,

    _class_interface_header: ($) =>
      seq(repeat(choice($._declaration_modifiers, $.attribute_macro)), "@interface", $.identifier, optional(";")),

    _type_params: ($) =>
      prec.right(choice(seq($.generic_arguments, optional($.parameterized_arguments)), $.parameterized_arguments)),

    _class_interface_inheritance: ($) =>
      prec.right(
        1,
        choice(
          seq(":", field("superclass", $.identifier), optional($.parameterized_arguments)),
          seq("(", field("category", optional($.identifier)), ")"),
        ),
      ),

    class_implementation: ($) =>
      seq(
        $._class_implementation_header,
        optional($._type_params),
        optional($._class_implementation_inheritance),
        optional($.instance_variables),
        repeat($.implementation_definition),
        "@end",
      ),

    _class_implementation_header: ($) =>
      seq(repeat(choice($._declaration_modifiers, $.attribute_macro)), "@implementation", $.identifier, optional(";")),

    _class_implementation_inheritance: ($) =>
      prec(1, choice(seq(":", field("superclass", $.identifier)), seq("(", field("category", $.identifier), ")"))),

    protocol_reference_list: ($) => seq("<", commaSep1($.identifier), ">"),

    parameterized_arguments: ($) =>
      prec(
        -1,
        seq(
          "<",
          choice(
            commaSep1(
              seq(
                commaSep1(seq(optional(choice("__covariant", "__contravariant")), $._type_identifier)),
                optional(seq(":", $.type_name)),
              ),
            ),
            // commaSep1($._type_identifier),
            commaSep1($.type_name),
          ),
          ">",
        ),
      ),

    generic_arguments: ($) => prec.right(seq("(", commaSep1($._type_identifier), ")")),

    instance_variables: ($) =>
      seq(
        "{",
        repeat(seq(optional(choice($.attribute_specifier, $.attribute_declaration)), $.instance_variable)),
        "}",
        optional(";"),
      ),

    instance_variable: ($) =>
      choice($.visibility_specification, $.struct_declaration, $.atomic_declaration, $.preproc_ifdef, $.preproc_if),

    visibility_specification: (_) => choice("@private", "@protected", "@package", "@public"),

    protocol_declaration: ($) =>
      seq(
        repeat(choice($._declaration_modifiers, $.attribute_macro)),
        "@protocol",
        $.identifier,
        optional($.protocol_reference_list),
        repeat($.interface_declaration),
        repeat($.qualified_protocol_interface_declaration),
        "@end",
      ),

    compatibility_alias_declaration: ($) =>
      seq("@compatibility_alias", field("class", $.identifier), field("alias", $.identifier)),

    interface_declaration: ($) =>
      choice(
        $.declaration,
        $.property_declaration,
        $.method_declaration,
        $.function_definition,
        $.type_definition,
        alias($.preproc_if_in_interface_declaration, $.preproc_if),
        $.preproc_def,
        $.preproc_function_def,
        $.preproc_include,
        alias($.preproc_ifdef_in_interface_declaration, $.preproc_ifdef),
        $.preproc_undef,
        $.preproc_call,
        seq($.struct_specifier, ";"),
        $.audit_marker,
      ),

    qualified_protocol_interface_declaration: ($) =>
      choice(seq("@optional", repeat($.interface_declaration)), seq("@required", repeat($.interface_declaration))),

    implementation_definition: ($) =>
      prec(
        1,
        choice(
          $.function_definition,
          $.declaration,
          $.property_implementation,
          seq($.struct_specifier, ";"),
          $.method_definition,
          $.preproc_function_def,
          $.macro_type_specifier,
          $.type_definition,
          alias($.preproc_if_in_implementation_definition, $.preproc_if),
          alias($.preproc_ifdef_in_implementation_definition, $.preproc_ifdef),
          $.preproc_include,
          $.preproc_undef,
          $.preproc_def,
          $.preproc_call,
          $.audit_marker,
        ),
      ),

    property_implementation: ($) =>
      choice(
        seq("@synthesize", commaSep1(seq($.identifier, optional(seq("=", $.identifier)))), ";"),
        seq("@dynamic", optional("(class)"), commaSep1($.identifier), ";"),
      ),

    method_definition: ($) =>
      seq(
        choice("+", "-"), // class = '+', instance = '-'
        optional($.method_type),
        optional($.attribute_specifier),
        choice(
          seq(
            $.method_selector_no_list,
            optional(seq($.method_parameter, repeat(seq(optional($.method_selector), $.method_parameter)))),
          ),
          seq($.method_parameter, repeat(seq(optional($.method_selector), $.method_parameter))),
        ),
        optional(seq(",", choice("...", commaSep1(alias($.c_method_parameter, $.method_parameter))))),
        repeat($.declaration),
        repeat($._annotation),
        optional(";"),
        $.compound_statement,
        optional(";"),
      ),

    // What may follow a method or property: an attribute, or a macro such as `AF_API_UNAVAILABLE(macos)`
    _annotation: ($) => choice($._declaration_modifiers, alias($._annotation_call, $.call_expression)),

    _annotation_call: ($) =>
      prec.dynamic(-10, seq(field("function", $.identifier), field("arguments", $.argument_list))),

    method_type: ($) =>
      seq("(", commaSep1(seq(optional($.attribute_specifier), choice($.type_name, $.parameterized_arguments))), ")"),

    method_selector: ($) => prec.left(choice($.method_selector_no_list, seq($.keyword_selector, ","))),

    method_selector_no_list: ($) => choice($.identifier, $.keyword_selector, seq($.keyword_selector, ",", "...")),

    keyword_selector: ($) => repeat1($.keyword_declarator),

    keyword_declarator: ($) => seq(optional($.identifier), ";", optional($.method_type), $.identifier),

    property_declaration: ($) =>
      seq(
        optional($._declaration_modifiers),
        "@property",
        optional($.property_attributes_declaration),
        optional(choice($.attribute_specifier, $.attribute_declaration)),
        choice($.struct_declaration, $.atomic_declaration),
      ),

    property_attributes_declaration: ($) => seq("(", commaSep($.property_attribute), ")"),

    property_attribute: ($) => choice($.identifier, seq($.identifier, "=", $.identifier, optional(":"))),

    method_declaration: ($) =>
      seq(
        choice("+", "-"), // class = '+', instance = '-'
        optional($.method_type),
        optional(choice($.attribute_specifier, $.attribute_declaration)),
        repeat1(
          choice(
            seq($.method_selector, optional($.attribute_specifier), optional($.method_parameter)),
            $.method_parameter,
          ),
        ),
        optional(seq(",", choice("...", commaSep1(alias($.c_method_parameter, $.method_parameter))))),
        repeat($._annotation),
        repeat1(prec.right(";")),
      ),

    method_parameter: ($) =>
      prec.right(
        seq(
          ":",
          optional($.method_type),
          optional($._declaration_modifiers),
          choice($.identifier, $.keyword_identifier),
          repeat($._declaration_modifiers),
        ),
      ),

    c_method_parameter: ($) =>
      prec.left(
        seq(
          $._declaration_specifiers,
          commaSep1(prec.right(field("declarator", choice($._declarator, $.init_declarator)))),
        ),
      ),

    struct_declaration: ($) =>
      seq(repeat1($.specifier_qualifier), commaSep1($.struct_declarator), repeat($._annotation), ";"),

    atomic_declaration: ($) => seq("_Atomic", "(", $.type_specifier, ")", $._field_identifier, ";"),

    preproc_block: ($) => prec.right(seq($.identifier, "\n", repeat($._block_item), $.identifier, "\n")),

    specifier_qualifier: ($) => prec.right(choice($.type_specifier, $.type_qualifier, $.protocol_qualifier)),

    struct_declarator: ($) => choice($._declarator, seq(optional($._declarator), ":", $.expression)),

    field_declaration: ($) =>
      seq(
        $._declaration_specifiers,
        commaSep(seq(field("declarator", choice($._field_declarator, $.enum_specifier)), optional($.bitfield_clause))),
        optional($.bitfield_clause),
        optional($.attribute_specifier),
        ";",
      ),

    function_field_declarator: ($) =>
      prec.right(
        1,
        seq(
          field("declarator", $._field_declarator),
          field("parameters", $.parameter_list),
          repeat(choice($.attribute_specifier, $.type_qualifier)),
        ),
      ),
    function_type_declarator: ($) =>
      prec.right(
        1,
        seq(
          field("declarator", $._type_declarator),
          field("parameters", $.parameter_list),
          repeat(choice($.attribute_specifier, $.type_qualifier)),
        ),
      ),
    abstract_function_declarator: ($) =>
      prec.right(
        1,
        seq(
          field("declarator", optional($._abstract_declarator)),
          field("parameters", $.parameter_list),
          repeat(choice($.attribute_specifier, $.type_qualifier)),
        ),
      ),

    // This is missing binary expressions, others were kept so that macro code can be parsed better and code examples
    try_statement: ($) =>
      seq(
        choice("@try", "__try"),
        $.compound_statement,
        choice(seq(repeat1($.catch_clause), optional($.finally_clause)), $.finally_clause),
      ),

    catch_clause: ($) =>
      seq(choice("@catch", "__catch"), optional(seq("(", choice("...", $.type_name), ")")), $.compound_statement),

    finally_clause: ($) => seq(choice("@finally", "__finally"), $.compound_statement),

    throw_statement: ($) => seq("@throw", optional($.expression), ";"),

    selector_expression: ($) =>
      prec.left(
        seq("@selector", repeat1("("), choice($.identifier, $.method_identifier, prec(-1, /[^)]*/)), repeat1(")")),
      ),

    available_expression: ($) =>
      seq(
        choice("@available", "__builtin_available"),
        "(",
        commaSep1(choice($.identifier, seq($.identifier, $.version), "*")),
        ")",
      ),

    range_expression: ($) => prec.right(seq($.expression, "...", $.expression)),

    block_literal: ($) =>
      seq(
        "^",
        optional($.attribute_specifier),
        optional($.type_name),
        optional($.attribute_specifier),
        optional($.parameter_list),
        optional($.attribute_specifier),
        $.compound_statement,
      ),

    message_expression: ($) =>
      prec(
        C.PREC.CALL,
        seq(
          "[",
          field("receiver", choice($.expression, $.generic_specifier)),
          repeat1(seq(field("method", $.identifier), repeat(seq(":", commaSep1($.expression))))),
          "]",
        ),
      ),

    ms_asm_block: (_) => seq("__asm", "{", /[^}]*/, "}"),

    encode_expression: ($) => seq("@encode", "(", $.type_name, ")"),

    synchronized_statement: ($) => seq("@synchronized", "(", commaSep1($.expression), ")", $.compound_statement),

    parenthesized_declarator: ($) =>
      prec.dynamic(
        C.PREC.PAREN_DECLARATOR,
        seq("(", optional($.ms_call_modifier), repeat($._declaration_modifiers), $._declarator, ")"),
      ),
    parenthesized_field_declarator: ($) =>
      prec.dynamic(
        C.PREC.PAREN_DECLARATOR,
        seq("(", optional($.ms_call_modifier), repeat($._declaration_modifiers), $._field_declarator, ")"),
      ),
    parenthesized_type_declarator: ($) =>
      prec.dynamic(
        C.PREC.PAREN_DECLARATOR,
        seq("(", optional($.ms_call_modifier), repeat($._declaration_modifiers), $._type_declarator, ")"),
      ),
    abstract_parenthesized_declarator: ($) =>
      prec(1, seq("(", optional($.ms_call_modifier), repeat($._declaration_modifiers), $._abstract_declarator, ")")),

    pointer_declarator: ($) =>
      prec.dynamic(
        1,
        prec.right(
          seq(
            optional($.ms_based_modifier),
            "*",
            repeat($.ms_pointer_modifier),
            repeat($._declaration_modifiers),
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
            repeat($.ms_pointer_modifier),
            repeat($._declaration_modifiers),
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
            repeat($.ms_pointer_modifier),
            repeat($._declaration_modifiers),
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
            repeat($._declaration_modifiers),
            field("declarator", optional($._abstract_declarator)),
          ),
        ),
      ),
    block_pointer_declarator: ($) =>
      prec.dynamic(1, prec.right(seq("^", repeat($.type_qualifier), field("declarator", $._declarator)))),
    block_pointer_field_declarator: ($) =>
      prec.dynamic(1, prec.right(seq("^", repeat($.type_qualifier), field("declarator", $._field_declarator)))),
    block_pointer_type_declarator: ($) =>
      prec.dynamic(1, prec.right(seq("^", repeat($.type_qualifier), field("declarator", $._type_declarator)))),
    abstract_block_pointer_declarator: ($) =>
      prec.dynamic(
        1,
        prec.right(seq("^", repeat($.type_qualifier), field("declarator", optional($._abstract_declarator)))),
      ),

    generic_specifier: ($) => prec.right(seq($._type_identifier, repeat1(seq("<", commaSep1($.type_name), ">")))),

    type_specifier: ($, original) =>
      choice(original, $.typedefed_specifier, $.generic_specifier, $.typeof_specifier, $.array_type_specifier),

    typedefed_identifier: (_) => choice("BOOL", "IMP", "SEL", "Class", "id"),

    typedefed_specifier: ($) => prec.right(seq($.typedefed_identifier, optional($.protocol_reference_list))),

    // ranked below a subscript, which C's declarator-less declaration would otherwise take
    array_type_specifier: ($) =>
      prec.dynamic(-1, seq($.type_specifier, "[", optional(seq(repeat($.type_qualifier), $.expression)), "]")),

    atdef_field: ($) => seq("@defs", "(", $.identifier, ")"),

    _field_declaration_list_item: ($, original) => choice(original, $.atdef_field),

    protocol_qualifier: (_) => choice("out", "inout", "bycopy", "byref", "oneway", "in"),

    type_name: ($) =>
      prec.right(
        seq(
          repeat1(prec.right(choice($.specifier_qualifier, $.attribute_specifier, $._declarator))),
          optional($.protocol_reference_list),
          optional($._abstract_declarator),
        ),
      ),

    at_expression: ($) => prec.right(seq("@", $.expression)),

    number_literal: ($) => {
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
          /[uUlLwWfFbBdDiIjJ]*/,
        ),
      );
    },

    string_literal: ($) =>
      seq(
        choice(seq("@", '"'), 'L"', 'u"', 'U"', 'u8"', '"'),
        repeat(choice(alias(token.immediate(prec(1, /[^\\"\n]+/)), $.string_content), $.escape_sequence)),
        '"',
      ),

    dictionary_literal: ($) => seq("@", "{", optional(seq(commaSep1($.dictionary_pair), optional(","))), "}"),

    dictionary_pair: ($) => seq($.expression, ":", $.expression),

    array_literal: ($) => seq("@", "[", optional(seq(commaSep1($.expression), optional(","))), "]"),

    method_identifier: ($) =>
      prec.right(
        seq(
          optional($.identifier),
          repeat1(token.immediate(":")),
          repeat(seq($.identifier, repeat1(token.immediate(":")))),
        ),
      ),

    keyword_identifier: ($) => alias(prec(-3, choice("id", "in", "struct", "const")), $.identifier),
  },
});

/**
 * Creates a rule to match optionally match one or more of the rules
 * separated by a comma  and optionally ending with a comma
 *
 * @param {Rule} rule
 *
 * @returns {ChoiceRule}
 */
function optionalCommaSep(rule) {
  return optional(optionalCommaSep1(rule));
}

/**
 * Creates a rule to match one or more of the rules separated by a comma
 * and optionally ending with a comma
 *
 * @param {Rule} rule
 *
 * @returns {SeqRule}
 */
function optionalCommaSep1(rule) {
  return seq(rule, repeat(seq(optional(","), rule)));
}
