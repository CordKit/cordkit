import type { DiscordTheme } from '@cordkit/react';
import { StudioSelect } from '../studio/StudioSelect';

interface Choice<T extends string> {
	id: T;
	label: string;
}

const THEMES: ReadonlyArray<Choice<DiscordTheme>> = [
	{ id: 'dark', label: 'Dark' },
	{ id: 'ash', label: 'Ash' },
	{ id: 'darker', label: 'Darker' },
	{ id: 'onyx', label: 'Onyx' },
	{ id: 'light', label: 'Light' },
];

interface PreviewToolbarProps<T extends string> {
	label: string;
	options: ReadonlyArray<Choice<T>>;
	value: T;
	onChange: (value: T) => void;
	theme: DiscordTheme;
	onThemeChange: (theme: DiscordTheme) => void;
}

export function PreviewToolbar<T extends string>({
	label,
	options,
	value,
	onChange,
	theme,
	onThemeChange,
}: PreviewToolbarProps<T>) {
	return (
		<div className="ck-preview-toolbar">
			<fieldset className="ck-preview-options">
				<legend className="sr-only">{label}</legend>
				{options.map((item) => (
					<button
						aria-pressed={value === item.id}
						className="ck-pill-btn"
						key={item.id}
						onClick={() => onChange(item.id)}
						type="button"
					>
						{item.label}
					</button>
				))}
			</fieldset>
			<div className="ck-preview-picker ck-preview-topic">
				<span>{label}</span>
				<StudioSelect
					ariaLabel={label}
					value={value}
					options={options.map((item) => ({ value: item.id, label: item.label }))}
					onChange={(next) => onChange(next as T)}
				/>
			</div>
			<div className="ck-preview-picker ck-preview-theme">
				<span>Theme</span>
				<StudioSelect
					ariaLabel="Theme"
					value={theme}
					options={THEMES.map((item) => ({ value: item.id, label: item.label }))}
					onChange={(next) => onThemeChange(next as DiscordTheme)}
				/>
			</div>
		</div>
	);
}
