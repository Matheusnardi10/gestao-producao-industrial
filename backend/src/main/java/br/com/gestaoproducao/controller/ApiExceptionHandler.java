package br.com.gestaoproducao.controller;

import br.com.gestaoproducao.service.BusinessException;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import java.util.*;

@RestControllerAdvice
public class ApiExceptionHandler {
    public record ApiError(String code,String message,Map<String,String> fields){}
    @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class)
    public ResponseEntity<ApiError> integrity(Exception e){
        return ResponseEntity.status(409).body(new ApiError("DATABASE_CONFLICT","A operação viola uma restrição de integridade do banco.",Map.of()));
    }
    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiError> business(BusinessException e){return ResponseEntity.status(e.status()).body(new ApiError(e.code(),e.getMessage(),Map.of()));}
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> invalid(MethodArgumentNotValidException e){
        Map<String,String> fields=new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(f->fields.putIfAbsent(f.getField(),Objects.toString(f.getDefaultMessage(),"Valor inválido")));
        return ResponseEntity.badRequest().body(new ApiError("VALIDATION_ERROR","Verifique os campos informados.",fields));
    }
    @ExceptionHandler({HttpMessageNotReadableException.class,MethodArgumentTypeMismatchException.class})
    public ResponseEntity<ApiError> malformed(Exception e){return ResponseEntity.badRequest().body(new ApiError("INVALID_FORMAT","JSON, enumeração ou parâmetro inválido.",Map.of()));}
}
