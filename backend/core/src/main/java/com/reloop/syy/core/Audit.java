package com.reloop.syy.core;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.*;
import org.slf4j.*;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.*;

@Aspect
@Component
class Audit {
    private static final Logger log = LoggerFactory.getLogger(Audit.class);

    @Around("within(com.reloop.syy..*Controller)")
    public Object record(ProceedingJoinPoint call) throws Throwable {
        long start = System.nanoTime();
        var req=((ServletRequestAttributes)RequestContextHolder.currentRequestAttributes()).getRequest();
        String result="ok";
        try {
            return call.proceed();
        } catch(Throwable e) {
            result=e.getClass().getSimpleName();
            throw e;
        } finally {
            log.info("{} {} {} {}ms",req.getHeader("X-Request-Id"),call.getSignature().toShortString(),
                result,(System.nanoTime()-start)/1_000_000);
        }
    }
}
