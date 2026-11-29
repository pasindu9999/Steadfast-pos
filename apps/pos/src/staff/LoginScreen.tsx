import { useRegister, useSession } from '../ui/context';
import { StaffPinForm } from './StaffPinForm';

export function LoginScreen() {
  const { store, terminalCode } = useRegister();
  const signIn = useSession((session) => session.signIn);

  return (
    <main className="mx-auto max-w-md space-y-4 p-6">
      <h1 className="text-2xl font-bold">{store.name}</h1>
      <p>Terminal {terminalCode}. Who is serving?</p>
      <StaffPinForm minRole="cashier" submitLabel="Log in" onVerified={signIn} />
      {/* A plain link: the back office is a screen apart, with its own sign-in (ARCH §11). */}
      <a href="/admin" className="inline-flex min-h-12 items-center font-semibold underline">
        Back office
      </a>
    </main>
  );
}
