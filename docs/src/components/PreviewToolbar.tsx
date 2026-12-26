import type { DiscordTheme } from '@cordkit/react';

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
			<label className="ck-preview-picker ck-preview-topic">
				<span>{label}</span>
				<select
					value={value}
					onChange={(event) => {
						const item = options[event.currentTarget.selectedIndex];
						if (item) onChange(item.id);
					}}
				>
					{options.map((item) => (
						<option key={item.id} value={item.id}>
							{item.label}
						</option>
					))}
				</select>
			</label>
			<label className="ck-preview-picker ck-preview-theme">
				<span>Theme</span>
				<select
					value={theme}
					onChange={(event) => {
						const item = THEMES[event.currentTarget.selectedIndex];
						if (item) onThemeChange(item.id);
					}}
				>
					{THEMES.map((item) => (
						<option key={item.id} value={item.id}>
							{item.label}
						</option>
					))}
				</select>
			</label>
		</div>
	);
}
