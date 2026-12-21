"use client";

import { Input, Label, TextField, type TextFieldProps } from "@sdwa/components";

type TextInputProps = Omit<TextFieldProps, "children"> & {
	label: string;
	type?: "text" | "number" | "date" | "time" | "email" | "search";
	placeholder?: string;
	min?: number;
};

/** A labelled single-line field: the TextField + Label + Input trio diw uses everywhere. */
export function TextInput({ label, type = "text", placeholder, min, ...props }: TextInputProps) {
	return (
		<TextField type={type} {...props}>
			<Label>{label}</Label>
			<Input placeholder={placeholder} min={min} />
		</TextField>
	);
}
