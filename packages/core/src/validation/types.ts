export const ValidationIssueCode = {
	InvalidComponentType: 'INVALID_COMPONENT_TYPE',
	InvalidParent: 'INVALID_PARENT',
	ComponentCountExceeded: 'COMPONENT_COUNT_EXCEEDED',
	TextLengthExceeded: 'TEXT_LENGTH_EXCEEDED',
	PayloadSizeExceeded: 'PAYLOAD_SIZE_EXCEEDED',
	InvalidComponentId: 'INVALID_COMPONENT_ID',
	DuplicateComponentId: 'DUPLICATE_COMPONENT_ID',
	InvalidCustomId: 'INVALID_CUSTOM_ID',
	DuplicateCustomId: 'DUPLICATE_CUSTOM_ID',
	MissingRequiredField: 'MISSING_REQUIRED_FIELD',
	ForbiddenField: 'FORBIDDEN_FIELD',
	InvalidStringLength: 'INVALID_STRING_LENGTH',
	InvalidNumberRange: 'INVALID_NUMBER_RANGE',
	InvalidArrayLength: 'INVALID_ARRAY_LENGTH',
	InvalidMinMax: 'INVALID_MIN_MAX',
	InvalidUrl: 'INVALID_URL',
	InvalidValue: 'INVALID_VALUE',
	DuplicateOptionValue: 'DUPLICATE_OPTION_VALUE',
	InvalidDefaultCount: 'INVALID_DEFAULT_COUNT',
} as const;

export type ValidationIssueCode = (typeof ValidationIssueCode)[keyof typeof ValidationIssueCode];

export interface ValidationIssue {
	code: ValidationIssueCode;
	path: string;
	message: string;
}

export type ValidationResult =
	{ success: true } | { success: false; issues: ReadonlyArray<ValidationIssue> };
