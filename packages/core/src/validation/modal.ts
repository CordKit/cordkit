import { ComponentType } from '../constants';
import type { LabelChild, LabelComponent, ModalComponent, TextDisplayComponent } from '../types';
import {
	validateCheckbox,
	validateCheckboxGroup,
	validateColorPicker,
	validateFileUpload,
	validateRadioGroup,
	validateSelect,
	validateTextInput,
} from './components';
import {
	addIssue,
	createValidationState,
	type ValidationState,
	validateArrayLength,
	validateStringLength,
	visitComponentBase,
} from './shared';
import { ValidationIssueCode, type ValidationResult } from './types';

export function validateModalComponents(
	components: ReadonlyArray<ModalComponent>,
): ValidationResult {
	const state = createValidationState();
	validateArrayLength(components.length, 1, 5, 'components', state);
	for (const [index, component] of components.entries()) {
		const path = `components[${index}]`;
		visitComponentBase(component, path, state);
		if (component.type === ComponentType.Label) validateLabel(component, path, state);
		else if (component.type === ComponentType.TextDisplay)
			validateTextDisplay(component, path, state);
		else {
			addIssue(
				state,
				ValidationIssueCode.InvalidParent,
				path,
				'Modals may contain only Label and Text Display components.',
			);
		}
	}
	if (state.textDisplayLength > 4_000) {
		addIssue(
			state,
			ValidationIssueCode.TextLengthExceeded,
			'components',
			`Total TextDisplay content across a modal cannot exceed 4,000 characters; received ${state.textDisplayLength}.`,
		);
	}
	return state.issues.length === 0 ? { success: true } : { success: false, issues: state.issues };
}

function validateLabel(component: LabelComponent, path: string, state: ValidationState): void {
	validateStringLength(component.label, 1, 45, `${path}.label`, state);
	if (component.description !== undefined) {
		validateStringLength(component.description, 1, 100, `${path}.description`, state);
	}
	const childPath = `${path}.component`;
	visitComponentBase(component.component, childPath, state);
	validateLabelChild(component.component, childPath, state);
}

function validateLabelChild(component: LabelChild, path: string, state: ValidationState): void {
	switch (component.type) {
		case ComponentType.TextInput:
			validateTextInput(component, path, state);
			break;
		case ComponentType.StringSelect:
		case ComponentType.UserSelect:
		case ComponentType.RoleSelect:
		case ComponentType.MentionableSelect:
		case ComponentType.ChannelSelect:
			validateSelect(component, path, state, 'modal');
			break;
		case ComponentType.FileUpload:
			validateFileUpload(component, path, state);
			break;
		case ComponentType.RadioGroup:
			validateRadioGroup(component, path, state);
			break;
		case ComponentType.CheckboxGroup:
			validateCheckboxGroup(component, path, state);
			break;
		case ComponentType.Checkbox:
			validateCheckbox(component, path, state);
			break;
		case ComponentType.ColorPicker:
			validateColorPicker(component, path, state);
			break;
		default:
			addIssue(
				state,
				ValidationIssueCode.InvalidParent,
				path,
				'Unsupported Label child component.',
			);
	}
}

function validateTextDisplay(
	component: TextDisplayComponent,
	path: string,
	state: ValidationState,
): void {
	validateStringLength(component.content, 1, 4_000, `${path}.content`, state);
	state.textDisplayLength += component.content.length;
}
