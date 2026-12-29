import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

export interface SelectOption {
	value: string;
	label: string;
}

export interface SelectGroup {
	label: string;
	options: ReadonlyArray<SelectOption>;
}

export interface StudioSelectProps {
	id?: string;
	ariaLabel?: string;
	value: string;
	placeholder?: string;
	options?: ReadonlyArray<SelectOption>;
	groups?: ReadonlyArray<SelectGroup>;
	onChange: (value: string) => void;
	className?: string;
}

export function StudioSelect({
	id,
	ariaLabel,
	value,
	placeholder = 'Select...',
	options,
	groups,
	onChange,
	className,
}: StudioSelectProps) {
	const [open, setOpen] = useState(false);
	const [dropUp, setDropUp] = useState(false);
	const [activeIndex, setActiveIndex] = useState(-1);
	const rootRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const listId = useId();

	const normalizedGroups: ReadonlyArray<SelectGroup> = groups ?? [
		{ label: '', options: options ?? [] },
	];
	const flatOptions = normalizedGroups.flatMap((group) => group.options);
	const selectedOption = flatOptions.find((opt) => opt.value === value);
	const displayLabel = selectedOption?.label ?? placeholder;
	const triggerAriaLabel = ariaLabel
		? ariaLabel.toLowerCase().includes(displayLabel.toLowerCase())
			? ariaLabel
			: `${ariaLabel}: ${displayLabel}`
		: undefined;

	useEffect(() => {
		if (!open) return;
		const onPointerDown = (event: MouseEvent) => {
			if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
				setOpen(false);
			}
		};
		const onKey = (event: globalThis.KeyboardEvent) => {
			if (event.key === 'Escape') {
				setOpen(false);
				triggerRef.current?.focus();
			}
		};
		document.addEventListener('mousedown', onPointerDown);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('mousedown', onPointerDown);
			document.removeEventListener('keydown', onKey);
		};
	}, [open]);

	function openMenu(initialIndex?: number) {
		const rect = triggerRef.current?.getBoundingClientRect();
		if (rect) {
			const spaceBelow = window.innerHeight - rect.bottom;
			setDropUp(spaceBelow < 240 && rect.top > spaceBelow);
		}
		const currentIdx = flatOptions.findIndex((opt) => opt.value === value);
		setActiveIndex(initialIndex ?? Math.max(currentIdx, 0));
		setOpen(true);
	}

	function selectOption(opt: SelectOption) {
		onChange(opt.value);
		setOpen(false);
		triggerRef.current?.focus();
	}

	function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (!open) {
				openMenu(event.key === 'ArrowDown' ? 0 : Math.max(0, flatOptions.length - 1));
			} else if (flatOptions.length > 0) {
				setActiveIndex((prev) =>
					event.key === 'ArrowDown'
						? (prev + 1) % flatOptions.length
						: (prev - 1 + flatOptions.length) % flatOptions.length,
				);
			}
		} else if (event.key === 'Home' && open) {
			event.preventDefault();
			setActiveIndex(0);
		} else if (event.key === 'End' && open && flatOptions.length > 0) {
			event.preventDefault();
			setActiveIndex(flatOptions.length - 1);
		} else if ((event.key === 'Enter' || event.key === ' ') && open) {
			event.preventDefault();
			const picked = flatOptions[activeIndex];
			if (picked) selectOption(picked);
		} else if (event.key === 'Tab' && open) {
			setOpen(false);
		}
	}

	let optionCounter = 0;

	return (
		<div
			className={className ? `ck-select ${className}` : 'ck-select'}
			data-open={open || undefined}
			ref={rootRef}
		>
			<button
				id={id}
				ref={triggerRef}
				type="button"
				className="ck-select-trigger"
				aria-label={triggerAriaLabel}
				aria-haspopup="listbox"
				aria-expanded={open}
				aria-controls={open ? listId : undefined}
				onClick={() => (open ? setOpen(false) : openMenu())}
				onKeyDown={handleTriggerKeyDown}
			>
				<span className="ck-select-label">{displayLabel}</span>
				<svg
					className="ck-select-chevron"
					width="14"
					height="14"
					viewBox="0 0 12 12"
					fill="none"
					aria-hidden="true"
				>
					<path
						d="M2.5 4.25 6 7.75 9.5 4.25"
						stroke="currentColor"
						strokeWidth="1.7"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</svg>
			</button>
			{open && (
				<div
					id={listId}
					role="listbox"
					aria-label={ariaLabel ?? placeholder}
					className={dropUp ? 'ck-select-menu ck-select-menu-up' : 'ck-select-menu'}
				>
					{normalizedGroups.map((group) => {
						const items = group.options.map((opt) => {
							const idx = optionCounter++;
							const isSelected = opt.value === value;
							const isActive = idx === activeIndex;
							return (
								<button
									key={opt.value}
									type="button"
									role="option"
									aria-selected={isSelected}
									className="ck-select-option"
									data-active={isActive || undefined}
									data-selected={isSelected || undefined}
									onMouseEnter={() => setActiveIndex(idx)}
									onMouseDown={(event) => event.preventDefault()}
									onClick={() => selectOption(opt)}
								>
									<span className="ck-select-option-text">{opt.label}</span>
									{isSelected && (
										<span className="ck-select-check" aria-hidden="true">
											✓
										</span>
									)}
								</button>
							);
						});
						if (!group.label) return items;
						return (
							<fieldset className="ck-select-group" key={group.label}>
								<legend className="ck-select-group-label">{group.label}</legend>
								{items}
							</fieldset>
						);
					})}
				</div>
			)}
		</div>
	);
}
