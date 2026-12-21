-- Compra sin cuenta: el pedido puede no tener usuario, guarda el correo de contacto y un token para ver la página de gracias
ALTER TABLE "Order" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Order" ADD COLUMN "contactEmail" TEXT, ADD COLUMN "accessToken" TEXT;
CREATE UNIQUE INDEX "Order_accessToken_key" ON "Order"("accessToken");
