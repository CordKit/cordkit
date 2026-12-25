import type { ComponentType } from '../constants';
import type { ComponentBase } from './common';
import type {
	CheckboxComponent,
	CheckboxGroupComponent,
	ColorPickerComponent,
	FileUploadComponent,
	ModalSelectComponent,
	RadioGroupComponent,
	TextInputComponent,
} from './interactive';
import type { TextDisplayComponent } from './message';

export type LabelChild =
	| TextInputComponent
	| ModalSelectComponent
	| FileUploadComponent
	| RadioGroupComponent
	| CheckboxGroupComponent
	| CheckboxComponent
	| ColorPickerComponent;

export interface LabelComponent extends ComponentBase<typeof ComponentType.Label> {
	label: string;
	description?: string;
	component: LabelChild;
}

export type ModalComponent = LabelComponent | TextDisplayComponent;

export interface ModalPayload {
	title: string;
	custom_id: string;
	components: ReadonlyArray<ModalComponent>;
}
