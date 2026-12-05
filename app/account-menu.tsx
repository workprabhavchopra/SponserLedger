'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { demoSignIn, signOut } from './actions';
import type { Role } from '../lib/models';

export function AccountMenu({ name, alternateRole, dealId }: { name: string; alternateRole?: Role; dealId?: string }) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function closeOnOutside(event: PointerEvent) {
      if (event.target instanceof Node && !disclosure.current?.contains(event.target) && disclosure.current)
        disclosure.current.open = false;
    }
    document.addEventListener('pointerdown', closeOnOutside);
    return () => document.removeEventListener('pointerdown', closeOnOutside);
  }, []);

  return <details ref={disclosure} className="account-menu"
    onKeyDown={event => {
      if (event.key !== 'Escape' || !disclosure.current?.open) return;
      disclosure.current.open = false;
      disclosure.current.querySelector('summary')?.focus();
    }}>
    <summary aria-label="Account menu">
      <span className="account-avatar" aria-hidden="true">{Array.from(name)[0]?.toUpperCase()}</span>
      <span className="account-trigger-name">{name.split(' ')[0]}</span><span className="disclosure-mark" aria-hidden="true" />
    </summary>
    <div className="account-popover">
      <p className="account-menu-name">{name}</p>
      <Link href="/account" onClick={() => { if (disclosure.current) disclosure.current.open = false; }}>Account settings</Link>
      {alternateRole && <form action={demoSignIn}>
        <input type="hidden" name="role" value={alternateRole} />
        {dealId && <input type="hidden" name="dealId" value={dealId} />}
        <button>Switch to {alternateRole}</button>
      </form>}
      <form className="menu-logout" action={signOut}><button>Log out</button></form>
    </div>
  </details>;
}
