import { ProvedorSessao } from '@/components/app/sessao';
import { ProvedorConfirmacao } from '@/components/app/confirmacao';
import { Casca } from '@/components/app/casca';

export default function LayoutAutenticado({ children }) {
  return (
    <ProvedorSessao>
      <ProvedorConfirmacao>
        <Casca>{children}</Casca>
      </ProvedorConfirmacao>
    </ProvedorSessao>
  );
}
