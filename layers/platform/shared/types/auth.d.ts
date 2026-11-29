declare module '#auth-utils' {
  interface User {
    sub: string
    email: string | null
  }
}

export {}
