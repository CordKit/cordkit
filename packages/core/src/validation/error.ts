import type { ValidationIssue } from './types';

export class ComponentValidationError extends Error {
	readonly issues: ReadonlyArray<ValidationIssue>;

	constructor(issues: ReadonlyArray<ValidationIssue>) {
		super(`Discord component validation failed with ${issues.length} issue(s)`);
		this.name = 'ComponentValidationError';
		this.issues = issues;
	}
}
