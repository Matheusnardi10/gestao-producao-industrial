import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { isProtectedApiUrl } from './auth-contract';

export const authInterceptor:HttpInterceptorFn=(req,next)=>{
  if(!isProtectedApiUrl(req.url))return next(req);
  const auth=inject(AuthService);
  const token=auth.token();
  if(!token)return next(req);
  return next(req.clone({setHeaders:{Authorization:'Bearer '+token}})).pipe(
    catchError(error=>{
      if(error instanceof HttpErrorResponse&&error.status===401)auth.invalidate(token);
      return throwError(()=>error);
    })
  );
};
