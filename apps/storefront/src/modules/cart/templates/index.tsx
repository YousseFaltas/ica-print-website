import { HttpTypes } from "@medusajs/types"

import CartTemplateClient from "./cart-template-client"

const CartTemplate = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  return (
    <div className="py-12">
      <div className="content-container" data-testid="cart-container">
        <CartTemplateClient cart={cart} customer={customer} />
      </div>
    </div>
  )
}

export default CartTemplate
