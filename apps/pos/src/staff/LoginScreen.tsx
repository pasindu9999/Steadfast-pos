import { useRegister, useSession } from '../ui/context';
import { DemoFooter } from '../ui/DemoFooter';
import { PANEL } from '../ui/styles';
import { StaffPinForm } from './StaffPinForm';

export function LoginScreen() {
  const { store, terminalCode } = useRegister();
  const signIn = useSession((session) => session.signIn);

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-6">
        <div className={`${PANEL} space-y-4 p-6 shadow-sm`}>
          <h1 className="text-3xl font-bold">{store.name}</h1>
          <p className="text-lg">Terminal {terminalCode}. Who is serving?</p>
          <StaffPinForm minRole="cashier" submitLabel="Log in" onVerified={signIn} />
        </div>
        {/* A plain link: the back office is a screen apart, with its own sign-in (ARCH §11). */}
        <a
          href="/admin"
          className="inline-flex min-h-12 items-center self-center font-semibold underline"
        >
          Back office
        </a>
      </main>
      <DemoFooter />
    </div>
  );
}
