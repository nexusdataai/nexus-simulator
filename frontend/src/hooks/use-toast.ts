/** StarHub-compatible toast API backed by sonner (nexus-simulator standard). */
import { toast as sonner } from 'sonner';

type ToastInput = {
  title?: string;
  description?: string;
  variant?: 'default' | 'destructive';
};

export function useToast() {
  const toast = ({ title, description, variant }: ToastInput) => {
    const line = description ? `${title ?? ''}${title ? ' — ' : ''}${description}` : (title ?? '');
    if (variant === 'destructive') {
      sonner.error(line || 'Something went wrong');
    } else {
      sonner.success(line || 'Done');
    }
  };
  return { toast };
}