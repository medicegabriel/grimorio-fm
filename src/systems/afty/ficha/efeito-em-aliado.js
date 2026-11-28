/* A metade do destinatário de um uso é `efeitosAlvo`, uma lista ordenada de efeitos JSON.
   Cura em Grupo devolve `efeitosAlvo` por id de destinatário. O uso direto também devolve
   `sessaoAlvo`/`sessoesAlvo` por compatibilidade. `soDireto` exige a sessão viva do aliado.

   `buff`: { instancia: { id, origemNome, aplicadoPor?, beneficios, rodadas?, terminaNoDescanso?, ... } }
   `pvTemporario` / `peTemporario`: { fonte, valor } (o maior saldo da mesma fonte)
   `cura`: { valor, externa?, reversa? } (valor calculado, teto e estado vital do alvo na aplicação)
   `condicao`: { removerId } (id da instância)
   `registro`: { linha } (id e ts vêm do uso)

   O chamador resolve permissões, alcance, custo, pré-condições e idempotência do uso inteiro.
   `ctx` pode trazer `aplicadorId` e `turnoEmCurso` para carimbar a duração do buff.
   O retorno é a sessão resultante. A função não sorteia, não lê relógio e não grava. */
import { aplicaCura, aplicaPeTemporario, defineCondicoes, registraRolagem } from "./ficha-sessao";
import { comBuff } from "./ficha-uso-estado";

export function aplicarEfeitoEmAliado(sessaoAlvo, derivedAlvo, efeito, ctx = {}) {
  switch (efeito?.tipo) {
    case "buff": {
      const inst = efeito.instancia;
      if (!inst?.id || !inst.origemNome || !inst.beneficios?.length) return sessaoAlvo;
      const { aplicadorId, turnoEmCurso } = ctx;
      const rodadas = inst.rodadas != null || inst.beneficios.some((linha) => linha.rodadas != null);
      return comBuff(sessaoAlvo, {
        tipoFonte: "outro", somaPresumida: true,
        terminaNoDescanso: rodadas,
        ...inst, rec: true,
        ...(rodadas && aplicadorId ? { aplicadorId, aguardaFimDoTurno: turnoEmCurso?.id === aplicadorId } : {}),
      });
    }
    case "pvTemporario":
    case "peTemporario": {
      const { fonte, valor } = efeito;
      if (typeof fonte !== "string" || !fonte.trim() || !Number.isFinite(valor) || valor < 1) return sessaoAlvo;
      const pontos = Math.floor(valor);
      if (efeito.tipo === "peTemporario") return aplicaPeTemporario(sessaoAlvo, [{ chave: fonte, valor: pontos }]);
      const fontes = sessaoAlvo.pvTempFontes ?? {};
      if (Object.hasOwn(fontes, fonte) && fontes[fonte] >= pontos) return sessaoAlvo;
      return { ...sessaoAlvo, pvTempFontes: { ...fontes, [fonte]: pontos } };
    }
    case "cura":
      if (!Number.isFinite(efeito.valor) || !Number.isFinite(derivedAlvo?.hp)
        || (efeito.reversa && derivedAlvo.origemEstruturalId === "maldicao")) return sessaoAlvo;
      return aplicaCura(sessaoAlvo, efeito.valor, derivedAlvo.hp, { externa: efeito.externa });
    case "condicao": {
      if (typeof efeito.removerId !== "string" || !efeito.removerId) return sessaoAlvo;
      const atuais = sessaoAlvo.condicoes ?? [];
      const restantes = atuais.filter((condicao) => condicao?.id !== efeito.removerId);
      return restantes.length === atuais.length ? sessaoAlvo : defineCondicoes(sessaoAlvo, restantes);
    }
    case "registro": {
      const log = sessaoAlvo.log ?? [];
      const linha = efeito.linha;
      if (!linha?.id || !Number.isFinite(linha.ts)) return sessaoAlvo;
      return registraRolagem({ ...sessaoAlvo, log: log.filter((anterior) => anterior.id !== linha.id) }, linha);
    }
    default: return sessaoAlvo;
  }
}

export function aplicarEfeitosEmAliado(sessaoAlvo, derivedAlvo, efeitos, ctx) {
  return efeitos.reduce((sessao, efeito) => aplicarEfeitoEmAliado(sessao, derivedAlvo, efeito, ctx), sessaoAlvo);
}
