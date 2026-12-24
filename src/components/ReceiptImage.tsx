import type { ImgHTMLAttributes } from 'react';
import { useReceiptSrc } from '../lib/receipt';

type ReceiptImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { path: string };

export default function ReceiptImage({ path, alt, ...props }: ReceiptImageProps) {
  const src = useReceiptSrc(path);
  if (!src) return <span aria-label={alt} className="receipt-loading" role="img" />;
  return <img alt={alt} src={src} {...props} />;
}
