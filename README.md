# MedRel Ajustado

Alterações desta versão:

- Cabeçalho fixo no topo ao rolar a tela.
- Todas as mensagens de confirmação trocadas por popup bonito e animado.
- Botão "Imprimir Período" movido para a frente do período na guia Relatórios.
- Exames agora são filtrados pela cidade logada usando `medExames.cidexam`.
- Inclusão e edição de exames gravam `cidexam` automaticamente com a cidade do usuário logado.
- Edição e exclusão de exames também respeitam `cidexam`.
- Relatórios continuam filtrando por `medRelatorio.CIDADE`.
- Impressão do período abre tela de impressão/salvar PDF.

## Importante

Para os exames aparecerem, o campo:

```text
medExames.cidexam
```

precisa ter exatamente o mesmo texto de:

```text
medUser.cidadeuser
```

Exemplo: se o usuário está com `cidadeuser = Picos`, os exames precisam ter `cidexam = Picos`.

## Rodar

```bash
npm install
npm start
```

Ou execute `start.bat`.
