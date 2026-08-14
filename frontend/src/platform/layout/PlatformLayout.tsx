import { Outlet } from 'react-router-dom'
import { GlobalSearch } from './GlobalSearch'
import { NotificationsDropdown } from './NotificationsDropdown'
import { ProfileMenu } from './ProfileMenu'
import { TopNav } from './TopNav'

/**
 * Shell for every authenticated GRSIP screen: fixed top navigation (with global
 * search, notifications and the officer profile) plus the routed page below.
 * The floating AI Knowledge Hub is attached in its build phase via floatingSlot.
 */
export function PlatformLayout({ floatingSlot }: { floatingSlot?: React.ReactNode }) {
  return (
    <div className="gov-root font-sans">
      <TopNav
        rightSlot={
          <>
            <GlobalSearch />
            <NotificationsDropdown />
            <ProfileMenu />
          </>
        }
      />
      <main className="pt-[104px]">
        <Outlet />
      </main>
      {floatingSlot}
    </div>
  )
}
