import { createContext, useContext } from 'react'
import { at, type Role } from './api'

export interface Me { id: string; name: string; role: Role; email: string; institute: string }

export const MeContext = createContext<{ me: Me | null }>({ me: null })

/** The signed-in person. Only use it on pages that need a login. */
export const useMe = () => useContext(MeContext).me!

/** Where each person starts. */
export const homeOf = (me: Me) => (me.role === 'owner' ? '/owner' : at(me.role, me.name))
