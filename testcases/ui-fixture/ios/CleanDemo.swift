import SwiftUI

struct OrderActions: View {
    var body: some View {
        Button("保存修改") {
            save()
        }
        .frame(minHeight: 44)
        .accessibilityIdentifier("order.save")
    }

    func save() {}
}
