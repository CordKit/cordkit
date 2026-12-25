import type { ComponentEmbedPayload, MessageComponent, ModalComponent } from '../types';
import { ComponentValidationError } from './error';
import { validateComponentEmbed, validateMessageComponents } from './message';
import { validateModalComponents } from './modal';

export { ComponentValidationError } from './error';
export { validateComponentEmbed, validateMessageComponents } from './message';
export { validateModalComponents } from './modal';
export type { ValidationIssue, ValidationResult } from './types';
export { ValidationIssueCode } from './types';

export function assertValidMessageComponents(
	components: ReadonlyArray<MessageComponent>,
): asserts components is ReadonlyArray<MessageComponent> {
	const result = validateMessageComponents(components);
	if (!result.success) throw new ComponentValidationError(result.issues);
}

export function assertValidModalComponents(
	components: ReadonlyArray<ModalComponent>,
): asserts components is ReadonlyArray<ModalComponent> {
	const result = validateModalComponents(components);
	if (!result.success) throw new ComponentValidationError(result.issues);
}

export function assertValidComponentEmbed(
	payload: ComponentEmbedPayload,
): asserts payload is ComponentEmbedPayload {
	const result = validateComponentEmbed(payload);
	if (!result.success) throw new ComponentValidationError(result.issues);
}
