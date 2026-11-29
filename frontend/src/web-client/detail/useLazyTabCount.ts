"use client";

import * as React from "react";

/**
 * Contagem "eager" para abas autocontidas - que buscam os próprios dados
 * dentro do componente da aba, sem acoplar ao engine do Detail (padrão
 * decidido em 2026-11-21). Sem isso, o badge da aba fica em 0/escondido
 * até a aba ser aberta pelo menos uma vez, porque o Radix Tabs só monta
 * o conteúdo da aba ativa (`DetailTabsRenderer`, achado em 2026-11-29 -
 * ver `PLAN.md`): o `onCountChange` que a seção já chama só dispara
 * depois do primeiro mount, não quando o Detail abre.
 *
 * `fetchCount` roda uma vez, assim que o Detail monta (ou quando
 * `enabled` vira true) - memoize com `useCallback` incluindo
 * token/projectId/etc., mesmo padrão já usado pros `load`/`loadX` de
 * cada seção. É a mesma contagem que a aba mostraria se fosse aberta
 * nesse instante, só que calculada sem esperar a aba abrir.
 *
 * Quando a aba abre de fato e a seção chama o `onCountChange` que já
 * existia (segundo valor devolvido aqui, passe como esse callback), o
 * valor real passa a ser a fonte de verdade e nunca mais é sobrescrito
 * pelo fetch eager (evita um valor eager que chegou atrasado "ganhar"
 * de um valor fresco, se os dois resolverem fora de ordem).
 */
export function useLazyTabCount(
  fetchCount: () => Promise<number>,
  enabled = true,
): [count: number, reportCount: (count: number) => void] {
  const [count, setCount] = React.useState(0);
  const authoritativeRef = React.useRef(false);

  React.useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetchCount()
      .then((value) => {
        if (active && !authoritativeRef.current) setCount(value);
      })
      .catch(() => {
        // Contagem auxiliar, só pro badge aparecer mais rápido - a lista
        // real (quando a aba abrir) é a fonte de verdade de qualquer
        // forma, então um erro aqui não precisa de tratamento visível.
      });
    return () => {
      active = false;
    };
  }, [enabled, fetchCount]);

  const reportCount = React.useCallback((value: number) => {
    authoritativeRef.current = true;
    setCount(value);
  }, []);

  return [count, reportCount];
}
