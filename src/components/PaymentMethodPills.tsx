import { paymentMethods } from './paymentMethods';

type PaymentMethodPillsProps = {
  selected: string[];
  onChange: (methods: string[]) => void;
  disabled?: boolean;
};

export default function PaymentMethodPills({ selected, onChange, disabled = false }: PaymentMethodPillsProps) {
  function toggle(method: string) {
    onChange(selected.includes(method)
      ? selected.filter((item) => item !== method)
      : [...selected, method]);
  }

  return (
    <div className="payment-method-pills">
      {paymentMethods.map((method) => {
        const active = selected.includes(method);
        return (
          <button
            aria-pressed={active}
            className={`payment-method-pill${active ? ' is-selected' : ''}`}
            disabled={disabled}
            key={method}
            onClick={() => toggle(method)}
            type="button"
          >
            {method}
          </button>
        );
      })}
    </div>
  );
}
