import { ComponentType } from '../constants';
import type { LabelChild, LabelComponent } from '../types';

export interface LabelBuilderOptions {
	label: string;
	component: LabelChild;
	id?: number;
	description?: string;
}

export function label(options: LabelBuilderOptions): LabelComponent {
	return {
		type: ComponentType.Label,
		label: options.label,
		component: options.component,
		...(options.id !== undefined && { id: options.id }),
		...(options.description !== undefined && { description: options.description }),
	};
}
