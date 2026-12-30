import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { safeReturnUrl } from './auth-contract';

export const workspaceGuard:CanActivateFn=(_route,state)=>{
  const auth=inject(AuthService),router=inject(Router);
  return auth.allowed()||router.createUrlTree(['/login'],{queryParams:{returnUrl:safeReturnUrl(state.url)}});
};
export const loginGuard:CanActivateFn=()=>{
  const auth=inject(AuthService),router=inject(Router);
  return !auth.allowed()||router.createUrlTree(['/']);
};
