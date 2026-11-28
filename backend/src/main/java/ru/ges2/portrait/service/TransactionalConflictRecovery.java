package ru.ges2.portrait.service;

import java.util.function.Supplier;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Recovers after PostgreSQL aborts a transaction on a unique constraint violation. Callers must not
 * re-read/write in the failed transaction — use {@link #inNewTransaction(Supplier)} after rollback.
 */
@Component
public class TransactionalConflictRecovery {

  private final TransactionTemplate requiresNew;

  public TransactionalConflictRecovery(PlatformTransactionManager transactionManager) {
    this.requiresNew = new TransactionTemplate(transactionManager);
    this.requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
  }

  public <T> T inNewTransaction(Supplier<T> work) {
    return requiresNew.execute(status -> work.get());
  }

  public static boolean isIntegrityViolation(Throwable ex) {
    Throwable cursor = ex;
    while (cursor != null) {
      if (cursor instanceof DataIntegrityViolationException) {
        return true;
      }
      cursor = cursor.getCause();
    }
    return false;
  }
}
