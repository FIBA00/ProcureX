export type ErrorDialogProps = {
	open: boolean;
	title: string;
	message: string;
	requestId?: string;
	onClose: () => void;
};
