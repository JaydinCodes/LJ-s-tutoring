import { Eye, EyeOff } from 'lucide-react';
import { useId, useState, type InputHTMLAttributes } from 'react';
import { TextInput } from '../../components/ui/FormField';

export function PasswordField({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="studio-password">
      <label id={`${id}-label`} htmlFor={id}>{label}</label>
      <div>
        <TextInput {...props} id={id} type={visible ? 'text' : 'password'} />
        <button type="button" aria-label={visible ? 'Hide typed characters' : 'Show typed characters'} aria-describedby={`${id}-label`} aria-controls={id} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
