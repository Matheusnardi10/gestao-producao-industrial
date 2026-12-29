package br.com.gestaoproducao.service;
public class BusinessException extends RuntimeException {
    private final String code;
    private final int status;
    public BusinessException(int status,String code,String message){super(message);this.status=status;this.code=code;}
    public String code(){return code;}
    public int status(){return status;}
    public static BusinessException notFound(String message){return new BusinessException(404,"NOT_FOUND",message);}
    public static BusinessException conflict(String message){return new BusinessException(409,"BUSINESS_CONFLICT",message);}
    public static BusinessException invalid(String message){return new BusinessException(400,"INVALID_INPUT",message);}
}
