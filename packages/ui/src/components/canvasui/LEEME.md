# Código de terceros

`cloth.tsx` es una copia de `@canvas-ui/cloth-react` (canvas-ui), el motor WebGL2 que dibuja la tela
del acceso. No es código de Emplea-a.

- No se edita aquí salvo para actualizar la copia completa.
- Se distribuye bajo la licencia del paquete original.
- Queda fuera de Oxlint y usa `useState` y `useEffect` internamente. La regla del repositorio que
  prohíbe esos hooks aplica a los componentes de la aplicación, no a esta copia.
- La interfaz tipada y el filtro por hardware viven en `../ui/cloth.tsx`.
